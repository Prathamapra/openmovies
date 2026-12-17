import {
  AD_BLOCK_DOMAINS,
  buildPopupGuardScriptBody,
  createStoreZip,
} from './_blocker';

export interface AndroidProjectFile {
  name: string;
  content: string;
}

function sanitizeAppUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return 'https://openmovies.thamapra.workers.dev';
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Fallback to default URL
  }
  return 'https://openmovies.thamapra.workers.dev';
}

function buildAdBlockerKt(): string {
  const hostLiterals = AD_BLOCK_DOMAINS.map((d) => `        "${d}"`).join(',\n');
  const guardScript = buildPopupGuardScriptBody(false)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/\r?\n/g, '\\n');

  return `package com.openmovies.app

import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

object AdBlocker {

    private val AD_HOSTS = setOf(
${hostLiterals}
    )

    private val DOWNLOAD_EXT_REGEX = Regex(
        "\\\\.(mp4|mkv|webm|mov|m3u8|mpd|srt|vtt|zip|mobileconfig)(\\\\?|$)",
        RegexOption.IGNORE_CASE
    )

    const val POPUP_GUARD_JS: String = "${guardScript}"

    fun shouldBlockRequest(uri: Uri?): Boolean {
        val host = uri?.host?.lowercase() ?: return false
        return AD_HOSTS.any { blocked ->
            host == blocked || host.endsWith(".$blocked")
        }
    }

    fun isDownloadOrPortalUrl(uri: Uri?): Boolean {
        if (uri == null) return false
        val host = uri.host?.lowercase() ?: ""
        if (host == "streamrip.fun" || host.endsWith(".streamrip.fun")) return true
        val path = uri.path ?: ""
        return DOWNLOAD_EXT_REGEX.containsMatchIn(path)
    }

    fun isAllowedMainFrameHost(host: String?, appHost: String?): Boolean {
        val cleanHost = host?.lowercase() ?: return false
        val cleanAppHost = appHost?.lowercase() ?: return false
        return cleanHost == cleanAppHost || cleanHost.endsWith(".$cleanAppHost")
    }

    fun emptyResponse(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            ByteArrayInputStream(ByteArray(0))
        )
    }
}
`;
}

function buildMainActivityKt(): string {
  return `package com.openmovies.app

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var setupOverlay: LinearLayout
    private lateinit var statusTitleView: TextView
    private lateinit var statusDetailView: TextView
    private lateinit var urlInputView: EditText

    private var fullscreenContainer: FrameLayout? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    private var activeAppUrl: String = ""
    private val activeAppHost: String?
        get() = try {
            Uri.parse(activeAppUrl).host
        } catch (_: Exception) {
            null
        }

    companion object {
        private const val PREFS_NAME = "openmovies_prefs"
        private const val KEY_SITE_URL = "site_url"
        private const val DEFAULT_URL = "https://openmovies.thamapra.workers.dev"
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    private fun normalizeUrl(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        return if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true)
        ) {
            trimmed
        } else {
            "https://$trimmed"
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#070709")
        window.navigationBarColor = Color.parseColor("#070709")
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedUrl = prefs.getString(KEY_SITE_URL, null)?.trim().orEmpty()
        val compiledUrl = BuildConfig.APP_URL.trim()
        activeAppUrl = normalizeUrl(
            when {
                savedUrl.isNotEmpty() -> savedUrl
                compiledUrl.isNotEmpty() -> compiledUrl
                else -> DEFAULT_URL
            }
        )

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#070709"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#070709"))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        progressBar = ProgressBar(
            this,
            null,
            android.R.attr.progressBarStyleHorizontal
        ).apply {
            max = 100
            progressTintList = ColorStateList.valueOf(Color.parseColor("#E11D48"))
            progressBackgroundTintList = ColorStateList.valueOf(Color.parseColor("#18181B"))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                dp(3),
                Gravity.TOP
            )
        }

        setupOverlay = buildSetupOverlay()

        rootContainer.addView(webView)
        rootContainer.addView(progressBar)
        rootContainer.addView(setupOverlay)
        setContentView(rootContainer)

        configureWebView()
        setupBackHandler()

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else if (activeAppUrl.isBlank()) {
            showSetupOverlay(
                title = "Connect Open Movies",
                detail = "Enter your deployed Open Movies website URL below to start streaming with ad & popup blocking enabled."
            )
        } else {
            loadActiveSite()
        }
    }

    private fun buildSetupOverlay(): LinearLayout {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#070709"))
            setPadding(dp(24), dp(24), dp(24), dp(24))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(20), dp(20), dp(20))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#111114"))
                cornerRadius = dp(14).toFloat()
                setStroke(dp(1), Color.parseColor("#27272A"))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        statusTitleView = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            text = "Connect Open Movies"
        }

        statusDetailView = TextView(this).apply {
            setTextColor(Color.parseColor("#A1A1AA"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(0, dp(8), 0, dp(16))
        }

        urlInputView = EditText(this).apply {
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#71717A"))
            hint = "https://your-site.workers.dev"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            setSingleLine(true)
            setText(activeAppUrl)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#070709"))
                cornerRadius = dp(10).toFloat()
                setStroke(dp(1), Color.parseColor("#3F3F46"))
            }
        }

        val actionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(14), 0, 0)
        }

        val loadBtn = Button(this).apply {
            text = "Open Site"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#E11D48"))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                0,
                dp(44),
                1f
            )
            setOnClickListener {
                val entered = normalizeUrl(urlInputView.text?.toString().orEmpty())
                if (entered.isBlank()) {
                    Toast.makeText(
                        this@MainActivity,
                        "Enter a valid https:// URL",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@setOnClickListener
                }
                activeAppUrl = entered
                getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_SITE_URL, entered)
                    .apply()
                loadActiveSite()
            }
        }

        actionsRow.addView(loadBtn)
        card.addView(statusTitleView)
        card.addView(statusDetailView)
        card.addView(urlInputView)
        card.addView(actionsRow)
        container.addView(card)
        return container
    }

    private fun showSetupOverlay(title: String, detail: String) {
        statusTitleView.text = title
        statusDetailView.text = detail
        urlInputView.setText(activeAppUrl)
        setupOverlay.visibility = View.VISIBLE
        progressBar.visibility = View.GONE
    }

    private fun loadActiveSite() {
        setupOverlay.visibility = View.GONE
        progressBar.progress = 10
        progressBar.visibility = View.VISIBLE
        webView.loadUrl(activeAppUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            loadWithOverviewMode = true
            useWideViewPort = true
            // Strip "; wv" token so video players behave identically to Chrome Android
            userAgentString = userAgentString
                .replace("; wv)", ")")
                .replace("; wv;", ";")
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                if (AdBlocker.shouldBlockRequest(request?.url)) {
                    return AdBlocker.emptyResponse()
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""

                if (scheme != "http" && scheme != "https") {
                    return true
                }

                if (AdBlocker.shouldBlockRequest(uri)) {
                    return true
                }

                if (request.isForMainFrame) {
                    val host = uri.host
                    if (AdBlocker.isAllowedMainFrameHost(host, activeAppHost) || request.isRedirect) {
                        return false
                    }
                    if (AdBlocker.isDownloadOrPortalUrl(uri)) {
                        startExternalOrDownload(uri)
                        return true
                    }
                    // Block external main-frame popunder / redirect hijacks
                    return true
                }

                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progressBar.visibility = View.GONE
                view?.evaluateJavascript(AdBlocker.POPUP_GUARD_JS, null)
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    val desc = error?.description?.toString().orEmpty().ifBlank { "Connection failed" }
                    showSetupOverlay(
                        title = "Unable to load site",
                        detail = "Could not load $activeAppUrl ($desc). Confirm your Open Movies URL below and tap Open Site."
                    )
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                super.onProgressChanged(view, newProgress)
                if (setupOverlay.visibility == View.VISIBLE) return
                if (newProgress in 1..99) {
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = newProgress
                } else if (newProgress >= 100) {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                // Reject all popup windows across every embed server without sandboxing
                return false
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (fullscreenContainer != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                val container = FrameLayout(this@MainActivity).apply {
                    setBackgroundColor(Color.BLACK)
                    layoutParams = FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                    addView(view)
                }
                fullscreenContainer = container
                customViewCallback = callback
                rootContainer.addView(container)
                setFullscreenSystemBars(true)
            }

            override fun onHideCustomView() {
                fullscreenContainer?.let { rootContainer.removeView(it) }
                fullscreenContainer = null
                customViewCallback?.onCustomViewHidden()
                customViewCallback = null
                setFullscreenSystemBars(false)
            }
        }

        webView.setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(url)).apply {
                    setMimeType(mimetype)
                    addRequestHeader("User-Agent", userAgent)
                    setDescription("Downloading from Open Movies")
                    val fileName = URLUtil.guessFileName(url, contentDisposition, mimetype)
                    setTitle(fileName)
                    setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                    )
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                }
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(this, "Download started", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                startExternalOrDownload(Uri.parse(url))
            }
        }
    }

    private fun startExternalOrDownload(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
            Toast.makeText(this, "Unable to open link", Toast.LENGTH_SHORT).show()
        }
    }

    private fun setFullscreenSystemBars(fullscreen: Boolean) {
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        if (fullscreen) {
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun setupBackHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (fullscreenContainer != null) {
                    webView.webChromeClient?.onHideCustomView()
                    return
                }
                if (webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
`;
}

export function getAndroidKotlinFiles(appUrl?: string): AndroidProjectFile[] {
  const safeUrl = sanitizeAppUrl(appUrl);
  return [
    {
      name: 'settings.gradle.kts',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "OpenMovies"
include(":app")
`,
    },
    {
      name: 'build.gradle.kts',
      content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
    },
    {
      name: 'gradle.properties',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      name: 'gradle/wrapper/gradle-wrapper.properties',
      content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
    },
    {
      name: 'app/build.gradle.kts',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val envAppUrl = System.getenv("OPENMOVIES_APP_URL")?.trim()
val configuredAppUrl = (if (!envAppUrl.isNullOrBlank()) envAppUrl else "${safeUrl.replace(/"/g, '\\"')}")
    .trimEnd('/')

android {
    namespace = "com.openmovies.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.openmovies.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.1"

        buildConfigField("String", "APP_URL", "\\"\${configuredAppUrl.replace("\\"", "\\\\\\"")}\\"")
        manifestPlaceholders["usesCleartext"] = configuredAppUrl.startsWith("http://").toString()
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        val ksPath = System.getenv("OPENMOVIES_KEYSTORE_PATH")
        if (!ksPath.isNullOrBlank()) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("OPENMOVIES_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("OPENMOVIES_KEY_ALIAS") ?: ""
                keyPassword = System.getenv("OPENMOVIES_KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
                ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

base {
    archivesName.set("OpenMovies")
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
}
`,
    },
    {
      name: 'app/proguard-rules.pro',
      content: `# Keep WebView JS interfaces and AndroidX defaults
-keepattributes *Annotation*
`,
    },
    {
      name: 'app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.OpenMovies"
        android:usesCleartextTraffic="\${usesCleartext}">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden"
            android:exported="true"
            android:hardwareAccelerated="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`,
    },
    {
      name: 'app/src/main/res/values/strings.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Open Movies</string>
</resources>
`,
    },
    {
      name: 'app/src/main/res/values/colors.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="cinema_bg">#070709</color>
    <color name="crimson_accent">#E11D48</color>
</resources>
`,
    },
    {
      name: 'app/src/main/res/values/themes.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.OpenMovies" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:windowBackground">@color/cinema_bg</item>
        <item name="android:statusBarColor">@color/cinema_bg</item>
        <item name="android:navigationBarColor">@color/cinema_bg</item>
    </style>
</resources>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#E11D48"
        android:pathData="M38,32 L78,54 L38,76 Z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/cinema_bg" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
    },
    {
      name: 'app/src/main/java/com/openmovies/app/AdBlocker.kt',
      content: buildAdBlockerKt(),
    },
    {
      name: 'app/src/main/java/com/openmovies/app/MainActivity.kt',
      content: buildMainActivityKt(),
    },
    {
      name: 'README.md',
      content: `# Open Movies — Android Kotlin App (Built-in Ad & Popup Blocker)

Pre-configured for: \`${safeUrl}\`

## Why it stops popups without iframe sandboxing
1. \`WebViewClient.shouldInterceptRequest\` blocks 50+ popunder, ad, and tracker domains before they load.
2. \`WebChromeClient.onCreateWindow\` + \`setSupportMultipleWindows(false)\` prevents all \`window.open\` / \`_blank\` popup tabs across Vidrift, VidSrc, 2Embed, 111Movies, MultiEmbed, and ApiPlayer without adding HTML \`sandbox\`.
3. \`WebViewClient.shouldOverrideUrlLoading\` blocks external popunder/app-store hijacks while keeping stream embeds and downloads working.

## Publish as an APK file

### Option 1: Build APK cleanly in Android Studio (Desktop)
1. Open this folder in **Android Studio**.
2. Go to **Build → Generate Signed App Bundle / APK → APK** (to create a release signing key for publishing) or **Build → Build APK(s)** for quick testing.
3. Your installable APK outputs at \`app/build/outputs/apk/release/OpenMovies-release.apk\`.

### Option 2: Automated Cloud APK Build (GitHub Actions)
If this repo is connected to GitHub, open **Actions → Build Android APK → Run workflow**, optionally pass your Cloudflare URL, and download the signed \`OpenMovies.apk\` artifact or GitHub Release.
`,
    },
  ];
}

export function buildAndroidKotlinZip(appUrl?: string): Uint8Array {
  return createStoreZip(getAndroidKotlinFiles(appUrl));
}

import {
  AD_BLOCK_DOMAINS,
  buildPopupGuardScriptBody,
  createStoreZip,
  EMBED_DOMAINS,
} from './_blocker';

function sanitizeStartUrl(rawUrl?: string | null): string {
  const fallback = 'https://ais-dev-v25jufrnyxqcmcohi6kkkh-959579892311.asia-northeast1.run.app';
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Ignore malformed URL
  }
  return fallback;
}

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildSettingsGradle(): string {
  return `pluginManagement {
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
`;
}

function buildRootGradle(): string {
  return `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`;
}

function buildGradleProperties(): string {
  return `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;
}

function buildAppGradle(): string {
  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.openmovies.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.openmovies.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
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

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
`;
}

function buildAndroidManifest(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.OpenMovies"
        android:usesCleartextTraffic="true">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
            android:exported="true"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`;
}

function buildStringsXml(startUrl: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Open Movies</string>
    <string name="start_url">${startUrl.replace(/&/g, '&amp;')}</string>
</resources>
`;
}

function buildColorsXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="cinema_bg">#070709</color>
    <color name="cinema_surface">#111114</color>
    <color name="cinema_accent">#E11D48</color>
</resources>
`;
}

function buildThemesXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.OpenMovies" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="android:windowBackground">@color/cinema_bg</item>
        <item name="android:statusBarColor">@color/cinema_bg</item>
        <item name="android:navigationBarColor">@color/cinema_bg</item>
    </style>
</resources>
`;
}

function buildAdBlockEngineKt(): string {
  const adDomainsKotlin = AD_BLOCK_DOMAINS.map((d) => `        "${d}"`).join(',\n');
  const embedDomainsKotlin = EMBED_DOMAINS.map((d) => `        "${d}"`).join(',\n');
  const guardB64 = toBase64Utf8(buildPopupGuardScriptBody(false));

  return `package com.openmovies.app

import android.net.Uri
import android.util.Base64
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.util.Locale

object AdBlockEngine {

    private val AD_DOMAINS = setOf(
${adDomainsKotlin}
    )

    private val EMBED_DOMAINS = setOf(
${embedDomainsKotlin}
    )

    val POPUP_GUARD_JS: String by lazy {
        val decoded = Base64.decode("${guardB64}", Base64.DEFAULT)
        String(decoded, Charsets.UTF_8)
    }

    fun isBlockedAdHost(host: String?): Boolean {
        if (host.isNullOrBlank()) return false
        val lower = host.lowercase(Locale.US)
        return AD_DOMAINS.any { lower == it || lower.endsWith(".\$it") }
    }

    fun isAllowedNavigationHost(host: String?, appHost: String?): Boolean {
        if (host.isNullOrBlank()) return false
        val lower = host.lowercase(Locale.US)
        if (!appHost.isNullOrBlank() && (lower == appHost || lower.endsWith(".\$appHost"))) {
            return true
        }
        return EMBED_DOMAINS.any { lower == it || lower.endsWith(".\$it") }
    }

    fun isDirectDownloadUrl(rawUrl: String?): Boolean {
        if (rawUrl.isNullOrBlank()) return false
        val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
        val host = uri.host?.lowercase(Locale.US).orEmpty()
        val path = uri.path?.lowercase(Locale.US).orEmpty()
        if (host.endsWith("streamrip.fun")) return true
        return path.endsWith(".mp4") ||
            path.endsWith(".mkv") ||
            path.endsWith(".webm") ||
            path.endsWith(".mov") ||
            path.endsWith(".m3u8") ||
            path.endsWith(".srt") ||
            path.endsWith(".vtt") ||
            path.endsWith(".mobileconfig")
    }

    fun emptyBlockedResponse(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            200,
            "OK",
            mapOf("Access-Control-Allow-Origin" to "*"),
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
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var rootContainer: FrameLayout
    private var fullscreenView: View? = null
    private var fullscreenCallback: WebChromeClient.CustomViewCallback? = null
    private var appHost: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val startUrl = getString(R.string.start_url)
        appHost = runCatching { Uri.parse(startUrl).host?.lowercase() }.getOrNull()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#070709"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#070709"))
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        configureWebView(webView)
        rootContainer.addView(webView)
        setContentView(rootContainer)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (fullscreenView != null) {
                    exitFullscreen()
                } else if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        webView.loadUrl(startUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(view: WebView) {
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)

        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            // Route popups through onCreateWindow so we can drop all ad popups natively without sandbox
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(true)
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            loadWithOverviewMode = true
            useWideViewPort = true
            userAgentString = userAgentString.replace("; wv", "")
        }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(
                view,
                AdBlockEngine.POPUP_GUARD_JS,
                setOf("*")
            )
        }

        view.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            enqueueDownload(url, userAgent, contentDisposition, mimeType)
        }

        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val url = request?.url ?: return null
                if (AdBlockEngine.isBlockedAdHost(url.host)) {
                    return AdBlockEngine.emptyBlockedResponse()
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val raw = uri.toString()
                val scheme = uri.scheme?.lowercase().orEmpty()
                if (scheme != "http" && scheme != "https") {
                    return true
                }
                if (AdBlockEngine.isBlockedAdHost(uri.host)) {
                    return true
                }
                if (AdBlockEngine.isDirectDownloadUrl(raw)) {
                    openExternalOrDownload(raw)
                    return true
                }
                if (request.isForMainFrame && !AdBlockEngine.isAllowedNavigationHost(uri.host, appHost)) {
                    // Block unexpected top-level redirect hijacks from embeds
                    return true
                }
                return false
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                view?.evaluateJavascript(AdBlockEngine.POPUP_GUARD_JS, null)
            }
        }

        view.webChromeClient = object : WebChromeClient() {
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val extraUrl = view?.hitTestResult?.extra
                if (isUserGesture && AdBlockEngine.isDirectDownloadUrl(extraUrl)) {
                    openExternalOrDownload(extraUrl!!)
                }
                // Returning false drops every popup/popunder window across all servers without sandbox
                return false
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (fullscreenView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                fullscreenView = view
                fullscreenCallback = callback
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                hideSystemBars(true)
                webView.visibility = View.GONE
                rootContainer.addView(
                    view,
                    FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                )
            }

            override fun onHideCustomView() {
                exitFullscreen()
            }
        }
    }

    private fun exitFullscreen() {
        val fsView = fullscreenView ?: return
        rootContainer.removeView(fsView)
        fullscreenView = null
        fullscreenCallback?.onCustomViewHidden()
        fullscreenCallback = null
        webView.visibility = View.VISIBLE
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        hideSystemBars(false)
    }

    private fun hideSystemBars(hide: Boolean) {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (hide) {
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun openExternalOrDownload(url: String) {
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    private fun enqueueDownload(
        url: String,
        userAgent: String,
        contentDisposition: String,
        mimeType: String
    ) {
        runCatching {
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(mimeType)
                addRequestHeader("User-Agent", userAgent)
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(
                    Environment.DIRECTORY_DOWNLOADS,
                    URLUtil.guessFileName(url, contentDisposition, mimeType)
                )
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(this, "Downloading to Downloads folder...", Toast.LENGTH_SHORT).show()
        }.onFailure {
            openExternalOrDownload(url)
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
`;
}

function buildKotlinReadme(startUrl: string): string {
  return `Open Movies — Native Android (Kotlin) App with Built-In Ad & Popup Blocker
===========================================================================

Configured Site URL: ${startUrl}

What is included:
- AdBlockEngine.kt: Blocks 50+ popunder, ad, and tracker domains natively inside WebView.shouldInterceptRequest + injects document-start popup-guard JS across every iframe.
- MainActivity.kt: Drops every popup/popunder window across all 7 servers via WebChromeClient.onCreateWindow (no iframe sandbox needed), supports landscape video fullscreen, and handles direct video downloads via Android DownloadManager.

How to build APK in Android Studio:
1. Extract this ZIP and open the folder in Android Studio.
2. Let Gradle sync finish (uses Android Gradle Plugin 8.7.3 + Kotlin 2.0.21).
3. Connect your Android phone (or emulator) and click Run, or select Build -> Build Bundle(s) / APK(s) -> Build APK(s).
`;
}

export function buildAndroidKotlinProjectZip(siteOrigin?: string | null): Uint8Array {
  const startUrl = sanitizeStartUrl(siteOrigin);
  return createStoreZip([
    { name: 'settings.gradle.kts', content: buildSettingsGradle() },
    { name: 'build.gradle.kts', content: buildRootGradle() },
    { name: 'gradle.properties', content: buildGradleProperties() },
    { name: 'README.txt', content: buildKotlinReadme(startUrl) },
    { name: 'app/build.gradle.kts', content: buildAppGradle() },
    { name: 'app/proguard-rules.pro', content: '' },
    { name: 'app/src/main/AndroidManifest.xml', content: buildAndroidManifest() },
    { name: 'app/src/main/res/values/strings.xml', content: buildStringsXml(startUrl) },
    { name: 'app/src/main/res/values/colors.xml', content: buildColorsXml() },
    { name: 'app/src/main/res/values/themes.xml', content: buildThemesXml() },
    {
      name: 'app/src/main/java/com/openmovies/app/AdBlockEngine.kt',
      content: buildAdBlockEngineKt(),
    },
    {
      name: 'app/src/main/java/com/openmovies/app/MainActivity.kt',
      content: buildMainActivityKt(),
    },
  ]);
}

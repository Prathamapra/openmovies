import type { AndroidProjectFile } from '../androidKotlin';

export function buildGradleAndResourceFiles(): AndroidProjectFile[] {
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
      content: `import java.net.HttpURLConnection
import java.net.URL

plugins {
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
        versionCode = System.getenv("OPENMOVIES_VERSION_CODE")?.toIntOrNull() ?: 2
        versionName = System.getenv("OPENMOVIES_VERSION_NAME")?.takeIf { it.isNotBlank() } ?: "2.0.0"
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
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
}

// Bundle Google Fonts Doto variable typeface for authentic Nothing dot-matrix headings
val fetchDotoFont = tasks.register("fetchDotoFont") {
    val targetFile = layout.projectDirectory.file("src/main/assets/fonts/doto.ttf").asFile
    outputs.file(targetFile)
    doLast {
        if (!targetFile.exists() || targetFile.length() < 10_000L) {
            try {
                targetFile.parentFile.mkdirs()
                val fontUrl = URL(
                    "https://raw.githubusercontent.com/google/fonts/main/ofl/doto/Doto%5BROND%2Cwght%5D.ttf"
                )
                val conn = fontUrl.openConnection() as HttpURLConnection
                conn.connectTimeout = 8000
                conn.readTimeout = 15000
                conn.instanceFollowRedirects = true
                if (conn.responseCode in 200..299) {
                    val bytes = conn.inputStream.use { it.readBytes() }
                    if (bytes.size > 10_000) {
                        targetFile.writeBytes(bytes)
                        logger.lifecycle("Bundled Doto dot-matrix font (\${bytes.size} bytes)")
                    }
                }
                conn.disconnect()
            } catch (e: Exception) {
                logger.warn("Could not download Doto font during build (app will fetch at runtime or fall back): \${e.message}")
            }
        }
    }
}

tasks.named("preBuild") {
    dependsOn(fetchDotoFont)
}
`,
    },
    {
      name: 'app/proguard-rules.pro',
      content: `# Keep AndroidX and WebView defaults
-keepattributes *Annotation*
`,
    },
    {
      name: 'app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission
        android:name="android.permission.WRITE_EXTERNAL_STORAGE"
        android:maxSdkVersion="28" />

    <uses-feature
        android:name="android.hardware.touchscreen"
        android:required="false" />
    <uses-feature
        android:name="android.software.leanback"
        android:required="false" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.OpenMovies"
        android:usesCleartextTraffic="true">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|keyboard|navigation|uiMode"
            android:exported="true"
            android:hardwareAccelerated="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity>
        <activity
            android:name=".PlayerActivity"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|keyboard|navigation|uiMode"
            android:exported="false"
            android:hardwareAccelerated="true" />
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
    <color name="cinema_bg">#000000</color>
    <color name="cinema_surface">#0A0A0A</color>
    <color name="crimson_accent">#D71921</color>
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
    <style name="Theme.OpenMovies.Dark" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:windowBackground">#000000</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
    </style>
    <style name="Theme.OpenMovies.Light" parent="Theme.Material3.Light.NoActionBar">
        <item name="android:windowBackground">#F4F4F4</item>
        <item name="android:statusBarColor">#F4F4F4</item>
        <item name="android:navigationBarColor">#F4F4F4</item>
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
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="4.5"
        android:strokeLineCap="round"
        android:pathData="M54,24 A30,30 0 1,1 53.9,24" />
    <path
        android:fillColor="#D71921"
        android:pathData="M45,38 L72,54 L45,70 Z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_nav_home.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M10,20v-6h4v6h5v-8h3L12,3 2,12h3v8z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_nav_discover.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM14.19,14.19L6,18l3.81,-8.19L18,6l-3.81,8.19zM12,10.9c-0.61,0 -1.1,0.49 -1.1,1.1s0.49,1.1 1.1,1.1 1.1,-0.49 1.1,-1.1 -0.49,-1.1 -1.1,-1.1z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_nav_anime.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M21,6h-7.59l3.29,-3.29L16,2l-4,4 -4,-4 -0.71,0.71L10.59,6H3C1.9,6 1,6.9 1,8v12c0,1.1 0.9,2 2,2h18c1.1,0 2,-0.9 2,-2V8c0,-1.1 -0.9,-2 -2,-2zM21,20H3V8h18v12zM9,10v8l7,-4z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_nav_search.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M15.5,14h-0.79l-0.28,-0.27C15.41,12.59 16,11.11 16,9.5 16,5.91 13.09,3 9.5,3S3,5.91 3,9.5 5.91,16 9.5,16c1.61,0 3.09,-0.59 4.23,-1.57l0.27,0.28v0.79l5,4.99L20.49,19l-4.99,-5zM9.5,14C7.01,14 5,11.99 5,9.5S7.01,5 9.5,5 14,7.01 14,9.5 11.99,14 9.5,14z" />
</vector>
`,
    },
    {
      name: 'app/src/main/res/drawable/ic_nav_library.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M17,3H7c-1.1,0 -2,0.9 -2,2v16l7,-3 7,3V5c0,-1.1 -0.9,-2 -2,-2z" />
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
      name: 'README.md',
      content: `# Open Movies — Standalone Native Android App (Kotlin)

A 100% self-contained Android app with built-in catalog discovery, on-device JSON & poster caching, native device-side downloads, all 7 stream servers, and built-in ad & popup blocking without relying on the website.

## Architecture
- **Direct On-Device Catalog**: Fetches Movies, TV Shows, Regional Cinema, and Anime straight from Cinemeta, IMDb, AniList GraphQL, AniZip, and Wikidata on the user's phone.
- **Efficient Local Caching**: Disk JSON cache with TTL + stale-while-revalidate fallback (\`ApiDiskCache\`), RAM + disk bitmap cache (\`PosterLoader\`), and local Watchlist / History persistence (\`UserStore\`).
- **Built-In Ad & Popup Blocking (No Sandbox)**: \`AdBlocker\` intercepts 50+ ad/popunder hosts at request level, blocks \`onCreateWindow\` popups natively, and injects \`POPUP_GUARD_JS\`.
- **On-Device Downloads**: Streamrip mirrors, Vidrift files, and sniffed direct video streams (\`.mp4\`, \`.mkv\`, \`.m3u8\`) are requested directly from the Android device and queued straight to Android \`DownloadManager\`.

## Build APK
- **GitHub Actions**: Run **Actions → Build Android APK → Run workflow**.
- **Android Studio**: Open this folder → **Build → Build APK(s)**.
`,
    },
  ];
}

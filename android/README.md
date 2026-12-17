# Open Movies — Android Kotlin App (Built-in Ad & Popup Blocker)

Pre-configured for: `https://openmovies.thamapra.workers.dev`

## Why it stops popups without iframe sandboxing
1. `WebViewClient.shouldInterceptRequest` blocks 50+ popunder, ad, and tracker domains before they load.
2. `WebChromeClient.onCreateWindow` + `setSupportMultipleWindows(false)` prevents all `window.open` / `_blank` popup tabs across Vidrift, VidSrc, 2Embed, 111Movies, MultiEmbed, and ApiPlayer without adding HTML `sandbox`.
3. `WebViewClient.shouldOverrideUrlLoading` blocks external popunder/app-store hijacks while keeping stream embeds and downloads working.

## Publish as an APK file

### Option 1: Build APK cleanly in Android Studio (Desktop)
1. Open this folder in **Android Studio**.
2. Go to **Build → Generate Signed App Bundle / APK → APK** (to create a release signing key for publishing) or **Build → Build APK(s)** for quick testing.
3. Your installable APK outputs at `app/build/outputs/apk/release/OpenMovies-release.apk`.

### Option 2: Automated Cloud APK Build (GitHub Actions)
If this repo is connected to GitHub, open **Actions → Build Android APK → Run workflow**, optionally pass your Cloudflare URL, and download the signed `OpenMovies.apk` artifact or GitHub Release.

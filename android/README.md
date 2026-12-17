# Open Movies — Standalone Native Android App (Kotlin)

A 100% self-contained Android app with built-in catalog discovery, on-device JSON & poster caching, native device-side downloads, all 7 stream servers, and built-in ad & popup blocking without relying on the website.

## Architecture
- **Direct On-Device Catalog**: Fetches Movies, TV Shows, Regional Cinema, and Anime straight from Cinemeta, IMDb, AniList GraphQL, AniZip, and Wikidata on the user's phone.
- **Efficient Local Caching**: Disk JSON cache with TTL + stale-while-revalidate fallback (`ApiDiskCache`), RAM + disk bitmap cache (`PosterLoader`), and local Watchlist / History persistence (`UserStore`).
- **Built-In Ad & Popup Blocking (No Sandbox)**: `AdBlocker` intercepts 50+ ad/popunder hosts at request level, blocks `onCreateWindow` popups natively, and injects `POPUP_GUARD_JS`.
- **On-Device Downloads**: Streamrip mirrors, Vidrift files, and sniffed direct video streams (`.mp4`, `.mkv`, `.m3u8`) are requested directly from the Android device and queued straight to Android `DownloadManager`.

## Build APK
- **GitHub Actions**: Run **Actions → Build Android APK → Run workflow**.
- **Android Studio**: Open this folder → **Build → Build APK(s)**.

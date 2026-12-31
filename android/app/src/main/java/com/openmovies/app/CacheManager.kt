package com.openmovies.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.widget.ImageView
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

class ApiDiskCache(context: Context) {

    private val dir = File(context.applicationContext.cacheDir, "openmovies_api_cache").apply {
        mkdirs()
    }

    private fun keyFile(key: String): File {
        val digest = MessageDigest.getInstance("SHA-256").digest(key.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02x".format(it) }
        return File(dir, "$hex.json")
    }

    @Synchronized
    fun get(key: String, allowStale: Boolean = false): String? {
        val file = keyFile(key)
        if (!file.exists()) return null
        return runCatching {
            val obj = JSONObject(file.readText(Charsets.UTF_8))
            val expiresAt = obj.optLong("expiresAt", 0L)
            val nowSec = System.currentTimeMillis() / 1000L
            if (!allowStale && expiresAt < nowSec) {
                return null
            }
            obj.optString("payload").takeIf { it.isNotEmpty() }
        }.getOrNull()
    }

    @Synchronized
    fun put(key: String, payload: String, ttlSeconds: Long) {
        runCatching {
            val nowSec = System.currentTimeMillis() / 1000L
            val wrapper = JSONObject().apply {
                put("expiresAt", nowSec + ttlSeconds)
                put("payload", payload)
            }
            keyFile(key).writeText(wrapper.toString(), Charsets.UTF_8)
        }
    }

    fun totalBytes(): Long {
        return dir.listFiles()?.sumOf { it.length() } ?: 0L
    }

    @Synchronized
    fun clearAll() {
        dir.listFiles()?.forEach { it.delete() }
    }
}

class PosterLoader(context: Context) {

    private val diskDir = File(context.applicationContext.cacheDir, "openmovies_poster_cache").apply {
        mkdirs()
    }
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newFixedThreadPool(4)

    private val memoryCache: LruCache<String, Bitmap> = object : LruCache<String, Bitmap>(
        ((Runtime.getRuntime().maxMemory() / 1024L) / 8L).toInt().coerceAtLeast(4096)
    ) {
        override fun sizeOf(key: String, bitmap: Bitmap): Int = (bitmap.byteCount / 1024).coerceAtLeast(1)
    }

    private fun hashKey(url: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(url.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun totalBytes(): Long {
        return diskDir.listFiles()?.sumOf { it.length() } ?: 0L
    }

    fun clearAll() {
        memoryCache.evictAll()
        diskDir.listFiles()?.forEach { it.delete() }
    }

    fun load(primaryUrl: String?, fallbackUrl: String?, imageView: ImageView) {
        val targetUrl = primaryUrl?.takeIf { it.startsWith("http") }
            ?: fallbackUrl?.takeIf { it.startsWith("http") }
        if (targetUrl == null) {
            imageView.tag = null
            imageView.setImageDrawable(null)
            return
        }

        imageView.tag = targetUrl
        memoryCache.get(targetUrl)?.let { cached ->
            imageView.setImageBitmap(cached)
            return
        }

        imageView.setImageDrawable(null)
        executor.execute {
            val bitmap = fetchOrReadDisk(targetUrl)
                ?: fallbackUrl?.takeIf { it != targetUrl && it.startsWith("http") }?.let {
                    fetchOrReadDisk(it)
                }

            if (bitmap != null) {
                memoryCache.put(targetUrl, bitmap)
                mainHandler.post {
                    if (imageView.tag == targetUrl) {
                        imageView.setImageBitmap(bitmap)
                    }
                }
            }
        }
    }

    private fun fetchOrReadDisk(url: String): Bitmap? {
        val file = File(diskDir, "${hashKey(url)}.img")
        if (file.exists() && file.length() > 0L) {
            decodeSampledFile(file)?.let { return it }
        }
        return runCatching {
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 6000
                readTimeout = 8000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) OpenMovies/2.0")
            }
            if (conn.responseCode in 200..299) {
                val bytes = conn.inputStream.use { it.readBytes() }
                conn.disconnect()
                if (bytes.isNotEmpty()) {
                    FileOutputStream(file).use { it.write(bytes) }
                    return@runCatching decodeSampledBytes(bytes)
                }
            } else {
                conn.disconnect()
            }
            null
        }.getOrNull()
    }

    private fun decodeSampledFile(file: File): Bitmap? {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, opts)
        opts.inSampleSize = calculateInSampleSize(opts, 420, 620)
        opts.inJustDecodeBounds = false
        return runCatching { BitmapFactory.decodeFile(file.absolutePath, opts) }.getOrNull()
    }

    private fun decodeSampledBytes(bytes: ByteArray): Bitmap? {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
        opts.inSampleSize = calculateInSampleSize(opts, 420, 620)
        opts.inJustDecodeBounds = false
        return runCatching { BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts) }.getOrNull()
    }

    private fun calculateInSampleSize(opts: BitmapFactory.Options, reqW: Int, reqH: Int): Int {
        val (h, w) = opts.outHeight to opts.outWidth
        var sample = 1
        if (h > reqH || w > reqW) {
            val halfH = h / 2
            val halfW = w / 2
            while ((halfH / sample) >= reqH && (halfW / sample) >= reqW) {
                sample *= 2
            }
        }
        return sample.coerceAtLeast(1)
    }
}

data class WatchProgress(
    val key: String,
    val mediaType: String,
    val season: Int,
    val episode: Int,
    val dub: Boolean,
    val serverId: String?,
    val positionSec: Long,
    val durationSec: Long,
    val updatedAt: Long
) {
    fun formatBadge(): String {
        val timePart = if (positionSec > 5L) UserStore.formatTimestamp(positionSec) else ""
        return when (mediaType) {
            "anime" -> if (timePart.isNotEmpty()) "Ep $episode · $timePart" else "Ep $episode"
            "tv" -> if (timePart.isNotEmpty()) "S$season E$episode · $timePart" else "S$season E$episode"
            else -> timePart
        }
    }

    fun progressPercent(): Int {
        if (positionSec <= 5L || durationSec <= 0L) return 0
        return ((positionSec * 100L) / durationSec).toInt().coerceIn(3, 98)
    }

    fun shouldShowResumeBanner(): Boolean =
        positionSec > 5L || ((mediaType == "tv" || mediaType == "anime") && (season > 1 || episode > 1))
}

class UserStore(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(
        "openmovies_native_store",
        Context.MODE_PRIVATE
    )

    companion object {
        private const val KEY_WATCHLIST = "watchlist_v2"
        private const val KEY_HISTORY = "history_v2"
        private const val KEY_POS_PREFIX = "pos_"
        private const val KEY_CAST_SERVER_URL = "cast_server_url_v1"
        private const val KEY_CAST_PAIRED_CODE = "cast_paired_code_v1"
        private const val KEY_CAST_AUTO_SYNC = "cast_auto_sync_v1"
        private const val KEY_PREFERRED_LANG = "preferred_lang_v1"
        private const val KEY_SERVER_HEALTH = "server_health_v1"
        private const val KEY_AUTO_FALLBACK = "auto_fallback_v1"
        private const val KEY_WATCH_PROGRESS = "watch_progress_v1"
        private const val MAX_WATCH_PROGRESS = 60
        private const val SERVER_COOLDOWN_MS = 10L * 60L * 1000L

        fun formatTimestamp(sec: Long): String {
            val total = sec.coerceAtLeast(0L)
            val h = total / 3600L
            val m = (total % 3600L) / 60L
            val s = total % 60L
            return if (h > 0L) {
                String.format(java.util.Locale.US, "%d:%02d:%02d", h, m, s)
            } else {
                String.format(java.util.Locale.US, "%d:%02d", m, s)
            }
        }

        fun formatRelativeTime(updatedAtMs: Long): String {
            if (updatedAtMs <= 0L) return ""
            val diffSec = ((System.currentTimeMillis() - updatedAtMs) / 1000L).coerceAtLeast(0L)
            if (diffSec < 60L) return "just now"
            val diffMin = diffSec / 60L
            if (diffMin < 60L) return "${diffMin}m ago"
            val diffHr = diffMin / 60L
            if (diffHr < 24L) return "${diffHr}h ago"
            val diffDays = diffHr / 24L
            if (diffDays < 30L) return "${diffDays}d ago"
            val diffMo = diffDays / 30L
            return "${diffMo}mo ago"
        }

        fun parseTimestampInput(raw: String): Long? {
            val cleaned = raw.trim().replace("[^0-9:]".toRegex(), "")
            if (cleaned.isEmpty()) return null
            if (!cleaned.contains(":")) {
                val mins = cleaned.toLongOrNull() ?: return null
                return (mins * 60L).coerceAtLeast(0L)
            }
            val parts = cleaned.split(":").map { it.toLongOrNull() }
            if (parts.any { it == null || it < 0L }) return null
            return when (parts.size) {
                2 -> (parts[0]!! * 60L) + parts[1]!!
                3 -> (parts[0]!! * 3600L) + (parts[1]!! * 60L) + parts[2]!!
                else -> null
            }
        }
        const val DEFAULT_CAST_SERVER_URL = "https://openmovies.thamapra.workers.dev"
        val PREFERRED_LANGUAGES: List<Pair<String, String>> = listOf(
            "auto" to "Auto",
            "en" to "English",
            "hi" to "Hindi",
            "ta" to "Tamil",
            "te" to "Telugu",
            "ml" to "Malayalam",
            "kn" to "Kannada",
            "bn" to "Bengali",
            "ja" to "Japanese",
            "ko" to "Korean",
            "es" to "Spanish",
            "fr" to "French"
        )
    }

    fun getWatchlist(): List<MediaItem> =
        MediaItem.listFromJsonString(prefs.getString(KEY_WATCHLIST, "[]") ?: "[]")

    fun isSaved(imdbId: String): Boolean =
        getWatchlist().any { it.imdbId.equals(imdbId, ignoreCase = true) }

    fun toggleWatchlist(item: MediaItem): Boolean {
        val current = getWatchlist().toMutableList()
        val existingIdx = current.indexOfFirst { it.imdbId.equals(item.imdbId, ignoreCase = true) }
        val nowSaved = if (existingIdx >= 0) {
            current.removeAt(existingIdx)
            false
        } else {
            current.add(0, item)
            true
        }
        prefs.edit().putString(KEY_WATCHLIST, MediaItem.listToJsonString(current)).apply()
        return nowSaved
    }

    fun getHistory(): List<MediaItem> =
        MediaItem.listFromJsonString(prefs.getString(KEY_HISTORY, "[]") ?: "[]")

    fun recordHistory(item: MediaItem) {
        val filtered = getHistory()
            .filterNot { it.imdbId.equals(item.imdbId, ignoreCase = true) }
            .toMutableList()
        filtered.add(0, item)
        prefs.edit().putString(KEY_HISTORY, MediaItem.listToJsonString(filtered.take(20))).apply()
    }

    fun clearHistory() {
        prefs.edit().remove(KEY_HISTORY).remove(KEY_WATCH_PROGRESS).apply()
    }

    private fun readWatchProgressMap(): JSONObject =
        runCatching { JSONObject(prefs.getString(KEY_WATCH_PROGRESS, "{}") ?: "{}") }
            .getOrDefault(JSONObject())

    fun watchProgressKey(item: MediaItem): String =
        item.imdbId.trim().lowercase().ifEmpty { "${item.mediaType}:${item.title.lowercase()}" }

    fun getWatchProgress(item: MediaItem): WatchProgress? {
        val key = watchProgressKey(item)
        val obj = readWatchProgressMap().optJSONObject(key) ?: return null
        return WatchProgress(
            key = key,
            mediaType = obj.optString("mediaType", item.mediaType),
            season = obj.optInt("season", 1).coerceAtLeast(1),
            episode = obj.optInt("episode", 1).coerceAtLeast(1),
            dub = obj.optBoolean("dub", false),
            serverId = obj.optString("serverId", "").ifBlank { null },
            positionSec = obj.optLong("positionSec", 0L).coerceAtLeast(0L),
            durationSec = obj.optLong("durationSec", 0L).coerceAtLeast(0L),
            updatedAt = obj.optLong("updatedAt", 0L).coerceAtLeast(0L)
        )
    }

    fun saveWatchProgress(
        item: MediaItem,
        season: Int = 1,
        episode: Int = 1,
        dub: Boolean = false,
        serverId: String? = null,
        positionSec: Long? = null,
        durationSec: Long? = null
    ): WatchProgress {
        val key = watchProgressKey(item)
        val existing = getWatchProgress(item)
        val safeSeason = if (item.mediaType == "tv") season.coerceAtLeast(1) else 1
        val safeEpisode = if (item.mediaType == "tv" || item.mediaType == "anime") episode.coerceAtLeast(1) else 1
        val sameEpisode = existing != null && (
            item.mediaType == "movie" || (existing.season == safeSeason && existing.episode == safeEpisode)
        )
        val nextPos = when {
            positionSec != null -> positionSec.coerceAtLeast(0L)
            sameEpisode -> existing!!.positionSec
            else -> 0L
        }
        val nextDur = when {
            durationSec != null && durationSec > 0L -> durationSec
            sameEpisode -> existing!!.durationSec
            else -> 0L
        }
        val nextEntry = WatchProgress(
            key = key,
            mediaType = item.mediaType,
            season = safeSeason,
            episode = safeEpisode,
            dub = if (item.mediaType == "anime") dub else false,
            serverId = serverId ?: existing?.serverId,
            positionSec = nextPos,
            durationSec = nextDur,
            updatedAt = System.currentTimeMillis()
        )
        val root = readWatchProgressMap()
        root.put(key, JSONObject().apply {
            put("mediaType", nextEntry.mediaType)
            put("season", nextEntry.season)
            put("episode", nextEntry.episode)
            put("dub", nextEntry.dub)
            if (!nextEntry.serverId.isNullOrBlank()) put("serverId", nextEntry.serverId)
            put("positionSec", nextEntry.positionSec)
            put("durationSec", nextEntry.durationSec)
            put("updatedAt", nextEntry.updatedAt)
        })
        // Trim to most recent MAX_WATCH_PROGRESS entries
        val keys = root.keys().asSequence().toList()
        if (keys.size > MAX_WATCH_PROGRESS) {
            val sorted = keys.sortedByDescending { k -> root.optJSONObject(k)?.optLong("updatedAt", 0L) ?: 0L }
            val trimmed = JSONObject()
            sorted.take(MAX_WATCH_PROGRESS).forEach { k ->
                root.optJSONObject(k)?.let { trimmed.put(k, it) }
            }
            prefs.edit().putString(KEY_WATCH_PROGRESS, trimmed.toString()).apply()
        } else {
            prefs.edit().putString(KEY_WATCH_PROGRESS, root.toString()).apply()
        }
        return nextEntry
    }

    fun clearAllWatchProgress() {
        prefs.edit().remove(KEY_WATCH_PROGRESS).apply()
    }

    fun savePlaybackPosition(key: String, seconds: Long) {
        if (seconds > 5L) {
            prefs.edit().putLong(KEY_POS_PREFIX + key, seconds).apply()
        }
    }

    fun getPlaybackPosition(key: String): Long =
        prefs.getLong(KEY_POS_PREFIX + key, 0L)

    fun clearPlaybackPosition(key: String) {
        prefs.edit().remove(KEY_POS_PREFIX + key).apply()
    }

    fun getCastServerUrl(): String {
        val saved = (prefs.getString(KEY_CAST_SERVER_URL, "") ?: "").trim().trimEnd('/')
        return saved.ifBlank { DEFAULT_CAST_SERVER_URL }
    }

    fun setCastServerUrl(url: String) {
        val cleaned = url.trim().trimEnd('/')
        prefs.edit().putString(KEY_CAST_SERVER_URL, cleaned.ifBlank { DEFAULT_CAST_SERVER_URL }).apply()
    }

    fun getPairedTvCode(): String? {
        val code = (prefs.getString(KEY_CAST_PAIRED_CODE, "") ?: "").filter { it.isDigit() }
        return if (code.length == 6) code else null
    }

    fun setPairedTvCode(code: String?) {
        val clean = code?.filter { it.isDigit() }.orEmpty()
        if (clean.length == 6) {
            prefs.edit().putString(KEY_CAST_PAIRED_CODE, clean).apply()
        } else {
            prefs.edit().remove(KEY_CAST_PAIRED_CODE).apply()
        }
    }

    fun isCastAutoSyncEnabled(): Boolean =
        prefs.getBoolean(KEY_CAST_AUTO_SYNC, true)

    fun setCastAutoSyncEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_CAST_AUTO_SYNC, enabled).apply()
    }

    fun getPreferredLanguage(): String {
        val raw = (prefs.getString(KEY_PREFERRED_LANG, "auto") ?: "auto").trim().lowercase()
        return if (PREFERRED_LANGUAGES.any { it.first == raw }) raw else "auto"
    }

    fun setPreferredLanguage(code: String) {
        val clean = code.trim().lowercase()
        val safe = if (PREFERRED_LANGUAGES.any { it.first == clean }) clean else "auto"
        prefs.edit().putString(KEY_PREFERRED_LANG, safe).apply()
    }

    fun getLanguageLabel(code: String? = null): String {
        val target = (code ?: getPreferredLanguage()).trim().lowercase()
        return PREFERRED_LANGUAGES.firstOrNull { it.first == target }?.second ?: "Auto"
    }

    fun isAutoFallbackEnabled(): Boolean =
        prefs.getBoolean(KEY_AUTO_FALLBACK, true)

    fun setAutoFallbackEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_AUTO_FALLBACK, enabled).apply()
    }

    fun mapServerKey(serverId: String): String {
        val id = serverId.trim().lowercase()
        return when {
            id.startsWith("vidrift") -> "vidrift"
            id.startsWith("apiplayer") -> "apiplayer"
            id.startsWith("111movies") -> "111movies"
            id.startsWith("hdplay4u") -> "hdplay4u"
            id.startsWith("vidsrc-mov") -> "vidsrc-mov"
            id.startsWith("vidsrc-buzz") -> "vidsrc-buzz"
            id.startsWith("2embed2") -> "2embed2"
            id.startsWith("2embed") -> "2embed"
            id.startsWith("multiembed") -> "multiembed"
            id.startsWith("zokoanime") -> "zokoanime"
            else -> id
        }
    }

    private fun readServerHealthJson(): JSONObject =
        runCatching { JSONObject(prefs.getString(KEY_SERVER_HEALTH, "{}") ?: "{}") }
            .getOrDefault(JSONObject())

    fun recordServerSuccess(serverId: String) {
        val key = mapServerKey(serverId)
        if (key.isEmpty()) return
        val root = readServerHealthJson()
        val entry = JSONObject().apply {
            put("lastOk", System.currentTimeMillis())
            put("failCount", 0)
        }
        root.put(key, entry)
        prefs.edit().putString(KEY_SERVER_HEALTH, root.toString()).apply()
    }

    fun recordServerFailure(serverId: String) {
        val key = mapServerKey(serverId)
        if (key.isEmpty()) return
        val root = readServerHealthJson()
        val prev = root.optJSONObject(key)
        val entry = JSONObject().apply {
            if (prev != null && prev.has("lastOk")) put("lastOk", prev.optLong("lastOk", 0L))
            put("lastFail", System.currentTimeMillis())
            put("failCount", ((prev?.optInt("failCount", 0) ?: 0) + 1).coerceAtMost(10))
        }
        root.put(key, entry)
        prefs.edit().putString(KEY_SERVER_HEALTH, root.toString()).apply()
    }

    fun isServerCoolingDown(serverId: String, edgeHealth: Map<String, Boolean>? = null): Boolean {
        val key = mapServerKey(serverId)
        if (key.isEmpty()) return false
        if (edgeHealth != null && edgeHealth[key] == false) return true
        val entry = readServerHealthJson().optJSONObject(key) ?: return false
        val lastFail = entry.optLong("lastFail", 0L)
        if (lastFail <= 0L) return false
        val lastOk = entry.optLong("lastOk", 0L)
        if (lastOk >= lastFail) return false
        return (System.currentTimeMillis() - lastFail) < SERVER_COOLDOWN_MS
    }

    fun pickBestHealthyServer(
        servers: List<StreamServer>,
        afterServerId: String? = null,
        edgeHealth: Map<String, Boolean>? = null
    ): StreamServer? {
        if (servers.isEmpty()) return null
        val startIdx = if (!afterServerId.isNullOrBlank()) {
            servers.indexOfFirst { it.id == afterServerId }
        } else -1
        val ordered = if (startIdx >= 0) {
            servers.drop(startIdx + 1) + servers.take(startIdx)
        } else {
            servers
        }
        return ordered.firstOrNull { !isServerCoolingDown(it.id, edgeHealth) }
            ?: ordered.firstOrNull()
            ?: servers.first()
    }
}

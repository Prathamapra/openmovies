package com.openmovies.app

import android.app.DownloadManager
import android.app.UiModeManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.recyclerview.widget.RecyclerView
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

object UiHelpers {

    private const val PREFS_NAME = "openmovies_prefs"
    private const val KEY_THEME = "app_theme"
    private const val KEY_MODE = "app_mode"

    var IS_NOTHING_THEME: Boolean = true
    var IS_DARK_MODE: Boolean = true
    var COLOR_BG: String = "#000000"
    var COLOR_SURFACE: String = "#0A0A0A"
    var COLOR_SURFACE_ALT: String = "#141414"
    var COLOR_BORDER: String = "#262626"
    var COLOR_BORDER_STRONG: String = "#3F3F3F"
    var COLOR_ACCENT: String = "#D71921"
    var COLOR_ACCENT_TINT: String = "#28D71921"
    var COLOR_TEXT: String = "#FFFFFF"
    var COLOR_TEXT_SECONDARY: String = "#D0D0D0"
    var COLOR_TEXT_MUTED: String = "#999999"
    var COLOR_HINT: String = "#737373"
    var COLOR_DOT: String = "#1FFFFFFF"
    var DOT_TYPEFACE: Typeface? = null
    const val TAG_DOT_HEADING: String = "om_dot_heading"
    private const val DOTO_FONT_URL =
        "https://raw.githubusercontent.com/google/fonts/main/ofl/doto/Doto%5BROND%2Cwght%5D.ttf"
    @Volatile
    private var dotFontFetching: Boolean = false
    private val fontExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    fun initFonts(context: Context, onLoaded: (() -> Unit)? = null) {
        if (DOT_TYPEFACE != null) {
            onLoaded?.invoke()
            return
        }
        val appCtx = context.applicationContext
        // 1. Try bundled asset font (compiled into APK by Gradle / GitHub Actions)
        val fromAssets = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Typeface.Builder(appCtx.assets, "fonts/doto.ttf")
                    .setFontVariationSettings("'ROND' 100, 'wght' 700")
                    .build()
            } else {
                Typeface.createFromAsset(appCtx.assets, "fonts/doto.ttf")
            }
        }.getOrNull()
        if (fromAssets != null) {
            DOT_TYPEFACE = fromAssets
            onLoaded?.invoke()
            return
        }
        // 2. Try cached font downloaded previously on device
        val cachedFile = File(appCtx.filesDir, "fonts/doto.ttf")
        if (cachedFile.exists() && cachedFile.length() > 10_000L) {
            val fromFile = loadTypefaceFromFile(cachedFile)
            if (fromFile != null) {
                DOT_TYPEFACE = fromFile
                onLoaded?.invoke()
                return
            }
        }
        // 3. Download once in background if missing
        if (dotFontFetching) return
        dotFontFetching = true
        fontExecutor.execute {
            try {
                cachedFile.parentFile?.mkdirs()
                val conn = (URL(DOTO_FONT_URL).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 15000
                    instanceFollowRedirects = true
                }
                if (conn.responseCode in 200..299) {
                    val bytes = conn.inputStream.use { it.readBytes() }
                    if (bytes.size > 10_000) {
                        cachedFile.writeBytes(bytes)
                        val loaded = loadTypefaceFromFile(cachedFile)
                        if (loaded != null) {
                            DOT_TYPEFACE = loaded
                            mainHandler.post { onLoaded?.invoke() }
                        }
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
                // Gracefully fall back to monospace
            } finally {
                dotFontFetching = false
            }
        }
    }

    private fun loadTypefaceFromFile(file: File): Typeface? = runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Typeface.Builder(file)
                .setFontVariationSettings("'ROND' 100, 'wght' 700")
                .build()
        } else {
            Typeface.createFromFile(file)
        }
    }.getOrNull()

    fun applySavedTheme(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isNothing = prefs.getString(KEY_THEME, "nothing") != "classic"
        val isDark = prefs.getString(KEY_MODE, "dark") != "light"
        applyThemeValues(isNothing, isDark)
    }

    fun toggleTheme(context: Context): Boolean {
        val next = !IS_NOTHING_THEME
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_THEME, if (next) "nothing" else "classic")
            .apply()
        applyThemeValues(next, IS_DARK_MODE)
        return next
    }

    fun toggleMode(context: Context): Boolean {
        val next = !IS_DARK_MODE
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_MODE, if (next) "dark" else "light")
            .apply()
        applyThemeValues(IS_NOTHING_THEME, next)
        return next
    }

    private fun applyThemeValues(isNothing: Boolean, isDark: Boolean) {
        IS_NOTHING_THEME = isNothing
        IS_DARK_MODE = isDark
        when {
            isNothing && isDark -> {
                COLOR_BG = "#000000"
                COLOR_SURFACE = "#0A0A0A"
                COLOR_SURFACE_ALT = "#161616"
                COLOR_BORDER = "#262626"
                COLOR_BORDER_STRONG = "#404040"
                COLOR_ACCENT = "#D71921"
                COLOR_ACCENT_TINT = "#2ED71921"
                COLOR_TEXT = "#FFFFFF"
                COLOR_TEXT_SECONDARY = "#D4D4D4"
                COLOR_TEXT_MUTED = "#999999"
                COLOR_HINT = "#737373"
                COLOR_DOT = "#21FFFFFF"
                StreamSources.brandColorHex = "d71921"
            }
            isNothing && !isDark -> {
                COLOR_BG = "#F4F4F4"
                COLOR_SURFACE = "#FFFFFF"
                COLOR_SURFACE_ALT = "#EAEAEA"
                COLOR_BORDER = "#D4D4D4"
                COLOR_BORDER_STRONG = "#A3A3A3"
                COLOR_ACCENT = "#D71921"
                COLOR_ACCENT_TINT = "#22D71921"
                COLOR_TEXT = "#0A0A0A"
                COLOR_TEXT_SECONDARY = "#2E2E2E"
                COLOR_TEXT_MUTED = "#595959"
                COLOR_HINT = "#737373"
                COLOR_DOT = "#1E000000"
                StreamSources.brandColorHex = "d71921"
            }
            !isNothing && isDark -> {
                COLOR_BG = "#070709"
                COLOR_SURFACE = "#111114"
                COLOR_SURFACE_ALT = "#1A1A20"
                COLOR_BORDER = "#27272A"
                COLOR_BORDER_STRONG = "#3F3F46"
                COLOR_ACCENT = "#E11D48"
                COLOR_ACCENT_TINT = "#29E11D48"
                COLOR_TEXT = "#F4F4F5"
                COLOR_TEXT_SECONDARY = "#D4D4D8"
                COLOR_TEXT_MUTED = "#A1A1AA"
                COLOR_HINT = "#71717A"
                COLOR_DOT = "#00000000"
                StreamSources.brandColorHex = "e11d48"
            }
            else -> {
                COLOR_BG = "#F8F8FA"
                COLOR_SURFACE = "#FFFFFF"
                COLOR_SURFACE_ALT = "#F1F1F4"
                COLOR_BORDER = "#E4E4E7"
                COLOR_BORDER_STRONG = "#D4D4D8"
                COLOR_ACCENT = "#E11D48"
                COLOR_ACCENT_TINT = "#1FE11D48"
                COLOR_TEXT = "#09090B"
                COLOR_TEXT_SECONDARY = "#27272A"
                COLOR_TEXT_MUTED = "#52525B"
                COLOR_HINT = "#71717A"
                COLOR_DOT = "#00000000"
                StreamSources.brandColorHex = "e11d48"
            }
        }
    }

    fun headingTypeface(): Typeface =
        if (IS_NOTHING_THEME) (DOT_TYPEFACE ?: Typeface.MONOSPACE) else Typeface.SANS_SERIF

    fun monoTypeface(): Typeface =
        if (IS_NOTHING_THEME) Typeface.MONOSPACE else Typeface.SANS_SERIF

    fun markDotHeading(tv: TextView, bold: Boolean = true) {
        tv.tag = TAG_DOT_HEADING
        tv.setTypeface(headingTypeface(), if (bold) Typeface.BOLD else Typeface.NORMAL)
    }

    fun refreshDotHeadings(root: View?) {
        if (root == null) return
        if (root is TextView && root.tag == TAG_DOT_HEADING) {
            val style = root.typeface?.style ?: Typeface.BOLD
            root.setTypeface(headingTypeface(), style)
        }
        if (root is ViewGroup) {
            for (i in 0 until root.childCount) {
                refreshDotHeadings(root.getChildAt(i))
            }
        }
    }

    fun cardRadiusDp(): Int = if (IS_NOTHING_THEME) 4 else 12
    fun heroRadiusDp(): Int = if (IS_NOTHING_THEME) 6 else 16
    fun btnRadiusDp(): Int = if (IS_NOTHING_THEME) 4 else 10
    fun chipRadiusDp(): Int = if (IS_NOTHING_THEME) 4 else 18

    fun formatHeading(title: String): String =
        if (IS_NOTHING_THEME) title.uppercase(Locale.US) else title

    fun dotGridBackground(context: Context): Drawable {
        if (!IS_NOTHING_THEME) {
            return ColorDrawable(Color.parseColor(COLOR_BG))
        }
        val spacing = dp(context, 18).coerceAtLeast(18)
        val dotRadius = (context.resources.displayMetrics.density * 1.15f).coerceAtLeast(1.2f)
        val tile = Bitmap.createBitmap(spacing, spacing, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(tile)
        canvas.drawColor(Color.parseColor(COLOR_BG))
        val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(COLOR_DOT)
            style = Paint.Style.FILL
        }
        val half = spacing / 2f
        canvas.drawCircle(half, half, dotRadius, dotPaint)
        val shader = BitmapShader(tile, Shader.TileMode.REPEAT, Shader.TileMode.REPEAT)
        val paint = Paint().apply { this.shader = shader }
        return object : Drawable() {
            override fun draw(c: Canvas) {
                c.drawRect(bounds, paint)
            }
            override fun setAlpha(alpha: Int) { paint.alpha = alpha }
            override fun setColorFilter(cf: android.graphics.ColorFilter?) { paint.colorFilter = cf }
            @Deprecated("Deprecated in Java")
            override fun getOpacity(): Int = android.graphics.PixelFormat.OPAQUE
        }
    }

    fun dottedDivider(context: Context): View = object : View(context) {
        private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(if (IS_NOTHING_THEME) COLOR_BORDER_STRONG else COLOR_BORDER)
            style = Paint.Style.STROKE
            strokeWidth = dp(context, 1).toFloat().coerceAtLeast(1f)
            if (IS_NOTHING_THEME) {
                pathEffect = DashPathEffect(floatArrayOf(dp(context, 3).toFloat(), dp(context, 4).toFloat()), 0f)
            }
        }
        private val path = Path()
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            path.reset()
            val y = height / 2f
            path.moveTo(0f, y)
            path.lineTo(width.toFloat(), y)
            canvas.drawPath(path, linePaint)
        }
    }.apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(context, 1).coerceAtLeast(1)
        )
    }

    fun brandLogoMark(context: Context, sizeDp: Int): View {
        val sizePx = dp(context, sizeDp)
        val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(COLOR_TEXT)
            style = Paint.Style.STROKE
            strokeWidth = context.resources.displayMetrics.density * (if (IS_NOTHING_THEME) 1.8f else 2f)
            strokeCap = Paint.Cap.ROUND
            if (IS_NOTHING_THEME) {
                pathEffect = DashPathEffect(
                    floatArrayOf(context.resources.displayMetrics.density * 1.6f, context.resources.displayMetrics.density * 2.8f),
                    0f
                )
            }
        }
        val playPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(COLOR_ACCENT)
            style = Paint.Style.FILL
        }
        val triPath = Path()
        return object : View(context) {
            override fun onDraw(canvas: Canvas) {
                super.onDraw(canvas)
                val cx = width / 2f
                val cy = height / 2f
                val r = (minOf(width, height) / 2f) - ringPaint.strokeWidth
                canvas.drawCircle(cx, cy, r, ringPaint)
                triPath.reset()
                val s = r * 0.44f
                triPath.moveTo(cx - s * 0.62f, cy - s)
                triPath.lineTo(cx + s * 1.05f, cy)
                triPath.lineTo(cx - s * 0.62f, cy + s)
                triPath.close()
                canvas.drawPath(triPath, playPaint)
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(sizePx, sizePx).apply {
                setMargins(0, 0, dp(context, 8), 0)
            }
        }
    }

    fun dp(context: Context, value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()

    fun roundedBg(
        fillHex: String,
        radiusDp: Int,
        context: Context,
        strokeHex: String? = null,
        strokeWidthDp: Int = 1
    ): GradientDrawable = GradientDrawable().apply {
        setColor(Color.parseColor(fillHex))
        cornerRadius = dp(context, radiusDp).toFloat()
        if (strokeHex != null) {
            setStroke(dp(context, strokeWidthDp), Color.parseColor(strokeHex))
        }
    }

    fun isTvDevice(context: Context): Boolean {
        val uiMode = context.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
        return uiMode?.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION
    }

    fun focusableBg(
        fillHex: String,
        radiusDp: Int,
        context: Context,
        strokeHex: String? = null,
        strokeWidthDp: Int = 1,
        focusStrokeHex: String = COLOR_ACCENT,
        focusStrokeWidthDp: Int = 2
    ): Drawable = StateListDrawable().apply {
        addState(
            intArrayOf(android.R.attr.state_focused),
            roundedBg(fillHex, radiusDp, context, focusStrokeHex, focusStrokeWidthDp)
        )
        addState(
            intArrayOf(android.R.attr.state_pressed),
            roundedBg(fillHex, radiusDp, context, focusStrokeHex, focusStrokeWidthDp)
        )
        addState(
            intArrayOf(),
            roundedBg(fillHex, radiusDp, context, strokeHex, strokeWidthDp)
        )
    }

    fun focusRingForeground(
        context: Context,
        radiusDp: Int,
        strokeHex: String = COLOR_ACCENT,
        strokeWidthDp: Int = 3
    ): Drawable = StateListDrawable().apply {
        addState(
            intArrayOf(android.R.attr.state_focused),
            GradientDrawable().apply {
                setColor(Color.TRANSPARENT)
                cornerRadius = dp(context, radiusDp).toFloat()
                setStroke(dp(context, strokeWidthDp), Color.parseColor(strokeHex))
            }
        )
        addState(intArrayOf(), ColorDrawable(Color.TRANSPARENT))
    }

    fun makeChipButton(
        context: Context,
        label: String,
        selected: Boolean,
        onClick: () -> Unit
    ): TextView = TextView(context).apply {
        text = if (IS_NOTHING_THEME) label.uppercase(Locale.US) else label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, if (IS_NOTHING_THEME) 11f else 12f)
        setTypeface(monoTypeface(), if (selected) Typeface.BOLD else Typeface.NORMAL)
        letterSpacing = if (IS_NOTHING_THEME) 0.04f else 0f
        setTextColor(if (selected) Color.WHITE else Color.parseColor(COLOR_TEXT_SECONDARY))
        background = focusableBg(
            fillHex = if (selected) COLOR_ACCENT else COLOR_SURFACE,
            radiusDp = chipRadiusDp(),
            context = context,
            strokeHex = if (selected) COLOR_ACCENT else if (IS_NOTHING_THEME) COLOR_BORDER_STRONG else COLOR_BORDER,
            focusStrokeHex = if (selected) "#FFFFFF" else COLOR_ACCENT,
            focusStrokeWidthDp = 2
        )
        isFocusable = true
        isClickable = true
        setPadding(dp(context, 12), dp(context, 7), dp(context, 12), dp(context, 7))
        gravity = Gravity.CENTER
        isSingleLine = true
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            setMargins(0, 0, dp(context, 8), 0)
        }
        setOnClickListener { onClick() }
    }

    fun copyToClipboard(context: Context, label: String, text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText(label, text))
        Toast.makeText(context, "Copied to clipboard", Toast.LENGTH_SHORT).show()
    }

    fun enqueueDeviceDownload(
        context: Context,
        url: String,
        titleHint: String? = null,
        userAgent: String? = null,
        referer: String? = null,
        mimeType: String? = null,
        contentDisposition: String? = null
    ): Boolean {
        val cleanUrl = url.trim()
        if (!cleanUrl.startsWith("http://", true) && !cleanUrl.startsWith("https://", true)) {
            return false
        }
        return try {
            val guessed = URLUtil.guessFileName(cleanUrl, contentDisposition, mimeType)
            val safeName = if (!titleHint.isNullOrBlank() && guessed.startsWith("downloadfile", true)) {
                val base = titleHint.replace(Regex("[^a-zA-Z0-9._-]+"), "_").take(48)
                val ext = cleanUrl.substringBefore('?').substringAfterLast('.', "mp4").take(6)
                "$base.$ext"
            } else {
                guessed
            }

            val req = DownloadManager.Request(Uri.parse(cleanUrl)).apply {
                setTitle(safeName)
                setDescription("Open Movies device download")
                if (!mimeType.isNullOrBlank() && mimeType != "application/octet-stream") {
                    setMimeType(mimeType)
                }
                val cookies = runCatching { CookieManager.getInstance().getCookie(cleanUrl) }.getOrNull()
                if (!cookies.isNullOrBlank()) {
                    addRequestHeader("Cookie", cookies)
                }
                addRequestHeader(
                    "User-Agent",
                    userAgent?.takeIf { it.isNotBlank() }
                        ?: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                )
                addRequestHeader("DNT", "1")
                addRequestHeader("Sec-GPC", "1")
                if (!referer.isNullOrBlank()) {
                    val originOnly = runCatching {
                        val u = Uri.parse(referer)
                        if (u.scheme != null && u.host != null) "${u.scheme}://${u.host}/" else null
                    }.getOrNull()
                    if (originOnly != null) {
                        addRequestHeader("Referer", originOnly)
                    }
                }
                setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                )
                setAllowedOverMetered(true)
                setAllowedOverRoaming(true)
                runCatching {
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName)
                }.onFailure {
                    setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, safeName)
                }
            }

            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(req)
            Toast.makeText(context, "Downloading $safeName directly to phone", Toast.LENGTH_SHORT).show()
            true
        } catch (_: Exception) {
            runCatching {
                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl)))
                true
            }.getOrDefault(false)
        }
    }

    fun queryDeviceDownloads(context: Context): List<DownloadRecord> {
        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val list = ArrayList<DownloadRecord>()
        val cursor = runCatching { dm.query(DownloadManager.Query()) }.getOrNull() ?: return list
        cursor.use { c ->
            val idIdx = c.getColumnIndex(DownloadManager.COLUMN_ID)
            val titleIdx = c.getColumnIndex(DownloadManager.COLUMN_TITLE)
            val statusIdx = c.getColumnIndex(DownloadManager.COLUMN_STATUS)
            val uriIdx = c.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
            val mimeIdx = c.getColumnIndex(DownloadManager.COLUMN_MEDIA_TYPE)
            val curBytesIdx = c.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
            val totBytesIdx = c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)

            while (c.moveToNext() && list.size < 30) {
                val id = if (idIdx >= 0) c.getLong(idIdx) else continue
                val title = if (titleIdx >= 0) c.getString(titleIdx) ?: "Download #$id" else "Download #$id"
                val status = if (statusIdx >= 0) c.getInt(statusIdx) else DownloadManager.STATUS_PENDING
                val localUri = if (uriIdx >= 0) c.getString(uriIdx) else null
                val mime = if (mimeIdx >= 0) c.getString(mimeIdx) else null
                val dl = if (curBytesIdx >= 0) c.getLong(curBytesIdx) else 0L
                val tot = if (totBytesIdx >= 0) c.getLong(totBytesIdx) else 0L

                val statusText = when (status) {
                    DownloadManager.STATUS_SUCCESSFUL -> {
                        val mb = if (tot > 0) String.format(Locale.US, "%.1f MB", tot / (1024.0 * 1024.0)) else "Ready"
                        "Completed · $mb"
                    }
                    DownloadManager.STATUS_RUNNING -> {
                        val pct = if (tot > 0) ((dl * 100L) / tot).toInt() else 0
                        if (pct > 0) "Downloading $pct%" else "Downloading..."
                    }
                    DownloadManager.STATUS_PAUSED -> "Paused"
                    DownloadManager.STATUS_FAILED -> "Failed"
                    else -> "Queued"
                }

                val isActive = status == DownloadManager.STATUS_PENDING ||
                    status == DownloadManager.STATUS_RUNNING ||
                    status == DownloadManager.STATUS_PAUSED
                val isFailed = status == DownloadManager.STATUS_FAILED

                list.add(
                    DownloadRecord(
                        id = id,
                        title = title,
                        statusText = statusText,
                        isSuccessful = status == DownloadManager.STATUS_SUCCESSFUL,
                        isActive = isActive,
                        isFailed = isFailed,
                        localUri = localUri,
                        mimeType = mime
                    )
                )
            }
        }
        return list
    }

    fun cancelOrRemoveDownload(context: Context, downloadId: Long): Int {
        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        return runCatching { dm.remove(downloadId) }.getOrDefault(0)
    }

    fun openDownloadedFile(context: Context, record: DownloadRecord) {
        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val contentUri = runCatching { dm.getUriForDownloadedFile(record.id) }.getOrNull()
            ?: record.localUri?.let { Uri.parse(it) }
        if (contentUri != null) {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, record.mimeType ?: "video/*")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runCatching {
                context.startActivity(intent)
                return
            }
        }
        runCatching {
            context.startActivity(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS))
        }.onFailure {
            Toast.makeText(context, "Open your Android Files → Downloads app", Toast.LENGTH_SHORT).show()
        }
    }
}

class MediaAdapter(
    private val posterLoader: PosterLoader,
    private val isHorizontal: Boolean,
    private val onClick: (MediaItem) -> Unit,
    private val onFocus: ((MediaItem) -> Unit)? = null,
    private val progressProvider: ((MediaItem) -> WatchProgress?)? = null
) : RecyclerView.Adapter<MediaAdapter.Holder>() {

    private var items: List<MediaItem> = emptyList()

    fun submitList(newItems: List<MediaItem>) {
        items = newItems
        notifyDataSetChanged()
    }

    class Holder(
        val root: LinearLayout,
        val posterView: ImageView,
        val badgeView: TextView,
        val progressBadgeView: TextView,
        val progressTrackView: FrameLayout,
        val progressFillView: View,
        val titleView: TextView,
        val metaView: TextView
    ) : RecyclerView.ViewHolder(root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val ctx = parent.context
        val cardWidth = if (isHorizontal) {
            UiHelpers.dp(ctx, 126)
        } else {
            ((ctx.resources.displayMetrics.widthPixels - UiHelpers.dp(ctx, 48)) / 3).coerceAtLeast(
                UiHelpers.dp(ctx, 96)
            )
        }
        val posterHeight = (cardWidth * 1.42f).toInt()

        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            isFocusable = true
            isClickable = true
            layoutParams = RecyclerView.LayoutParams(
                if (isHorizontal) cardWidth else ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                if (isHorizontal) {
                    setMargins(0, 0, UiHelpers.dp(ctx, 12), 0)
                } else {
                    setMargins(UiHelpers.dp(ctx, 5), UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 5), UiHelpers.dp(ctx, 10))
                }
            }
        }

        val frame = FrameLayout(ctx).apply {
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.cardRadiusDp(), ctx, UiHelpers.COLOR_BORDER)
            foreground = UiHelpers.focusRingForeground(ctx, UiHelpers.cardRadiusDp())
            isDuplicateParentStateEnabled = true
            clipToOutline = true
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                posterHeight
            )
        }
        root.setOnFocusChangeListener { v, hasFocus ->
            val scale = if (hasFocus) 1.04f else 1f
            v.animate().scaleX(scale).scaleY(scale).setDuration(110).start()
            v.elevation = if (hasFocus) UiHelpers.dp(ctx, 8).toFloat() else 0f
        }

        val posterView = ImageView(ctx).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        val badgeView = TextView(ctx).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(UiHelpers.monoTypeface(), Typeface.BOLD)
            setTextColor(Color.WHITE)
            background = UiHelpers.roundedBg(
                if (UiHelpers.IS_NOTHING_THEME) "#D9000000" else "#CC070709",
                UiHelpers.btnRadiusDp(),
                ctx,
                if (UiHelpers.IS_NOTHING_THEME) "#40FFFFFF" else "#33FFFFFF"
            )
            setPadding(UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2), UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2))
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.END
            ).apply {
                setMargins(0, UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 6), 0)
            }
        }

        val progressBadgeView = TextView(ctx).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f)
            setTypeface(UiHelpers.monoTypeface(), Typeface.BOLD)
            setTextColor(Color.WHITE)
            isSingleLine = true
            ellipsize = TextUtils.TruncateAt.END
            background = UiHelpers.roundedBg("#D9000000", 5, ctx, "#33FFFFFF")
            setPadding(UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2), UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.START
            ).apply {
                setMargins(UiHelpers.dp(ctx, 6), 0, UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 8))
            }
        }

        val progressFillView = View(ctx).apply {
            setBackgroundColor(Color.parseColor(UiHelpers.COLOR_ACCENT))
            layoutParams = FrameLayout.LayoutParams(0, FrameLayout.LayoutParams.MATCH_PARENT)
        }

        val progressTrackView = FrameLayout(ctx).apply {
            setBackgroundColor(Color.parseColor("#66000000"))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                UiHelpers.dp(ctx, 3),
                Gravity.BOTTOM
            )
            addView(progressFillView)
        }

        frame.addView(posterView)
        frame.addView(badgeView)
        frame.addView(progressBadgeView)
        frame.addView(progressTrackView)

        val titleView = TextView(ctx).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTypeface(UiHelpers.monoTypeface(), Typeface.BOLD)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, UiHelpers.dp(ctx, 6), 0, 0)
        }

        val metaView = TextView(ctx).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            setTypeface(if (UiHelpers.IS_NOTHING_THEME) Typeface.MONOSPACE else Typeface.SANS_SERIF, Typeface.NORMAL)
            isSingleLine = true
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, UiHelpers.dp(ctx, 2), 0, 0)
        }

        root.addView(frame)
        root.addView(titleView)
        root.addView(metaView)

        return Holder(root, posterView, badgeView, progressBadgeView, progressTrackView, progressFillView, titleView, metaView)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = items[position]
        holder.titleView.text = item.title

        val prog = progressProvider?.invoke(item)
        val badgeText = prog?.formatBadge().orEmpty()
        val relText = if (prog != null && prog.updatedAt > 0L) UserStore.formatRelativeTime(prog.updatedAt) else ""

        val typeLabel = when (item.mediaType) {
            "anime" -> "Anime"
            "tv" -> "TV"
            else -> "Movie"
        }
        val yearStr = item.year?.toString() ?: ""
        holder.metaView.text = if (relText.isNotEmpty() && prog?.shouldShowResumeBanner() == true) {
            "Last seen $relText"
        } else {
            listOf(yearStr, typeLabel).filter { it.isNotEmpty() }.joinToString(" · ")
        }

        if (badgeText.isNotEmpty() && prog != null) {
            holder.progressBadgeView.visibility = View.VISIBLE
            holder.progressBadgeView.text = badgeText
            val pct = prog.progressPercent()
            if (pct > 0) {
                holder.progressTrackView.visibility = View.VISIBLE
                holder.progressTrackView.post {
                    val totalW = holder.progressTrackView.width
                    if (totalW > 0) {
                        holder.progressFillView.layoutParams = FrameLayout.LayoutParams(
                            ((totalW * pct) / 100).coerceAtLeast(UiHelpers.dp(holder.progressTrackView.context, 4)),
                            FrameLayout.LayoutParams.MATCH_PARENT
                        )
                    }
                }
            } else {
                holder.progressTrackView.visibility = View.GONE
            }
        } else {
            holder.progressBadgeView.visibility = View.GONE
            holder.progressTrackView.visibility = View.GONE
        }

        if (item.rating != null && item.rating > 0) {
            holder.badgeView.visibility = View.VISIBLE
            holder.badgeView.text = String.format(Locale.US, "★ %.1f", item.rating)
        } else {
            holder.badgeView.visibility = View.GONE
        }

        val metahubFallback = if (item.imdbId.startsWith("tt")) {
            "https://images.metahub.space/poster/medium/${item.imdbId}/img"
        } else null
        posterLoader.load(item.posterUrl, metahubFallback, holder.posterView)

        holder.root.setOnClickListener { onClick(item) }
        holder.root.setOnFocusChangeListener { v, hasFocus ->
            val scale = if (hasFocus) 1.04f else 1f
            v.animate().scaleX(scale).scaleY(scale).setDuration(110).start()
            v.elevation = if (hasFocus) UiHelpers.dp(v.context, 8).toFloat() else 0f
            if (hasFocus) {
                onFocus?.invoke(item)
            }
        }
    }

    override fun getItemCount(): Int = items.size
}

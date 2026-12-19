package com.openmovies.app

import android.app.DownloadManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Environment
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
import java.util.Locale

object UiHelpers {

    const val COLOR_BG = "#070709"
    const val COLOR_SURFACE = "#111114"
    const val COLOR_BORDER = "#27272A"
    const val COLOR_ACCENT = "#E11D48"
    const val COLOR_TEXT_MUTED = "#A1A1AA"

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

    fun makeChipButton(
        context: Context,
        label: String,
        selected: Boolean,
        onClick: () -> Unit
    ): TextView = TextView(context).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTypeface(typeface, if (selected) Typeface.BOLD else Typeface.NORMAL)
        setTextColor(if (selected) Color.WHITE else Color.parseColor("#D4D4D8"))
        background = roundedBg(
            fillHex = if (selected) COLOR_ACCENT else COLOR_SURFACE,
            radiusDp = 8,
            context = context,
            strokeHex = if (selected) COLOR_ACCENT else COLOR_BORDER
        )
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

                list.add(
                    DownloadRecord(
                        id = id,
                        title = title,
                        statusText = statusText,
                        isSuccessful = status == DownloadManager.STATUS_SUCCESSFUL,
                        localUri = localUri,
                        mimeType = mime
                    )
                )
            }
        }
        return list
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
    private val onClick: (MediaItem) -> Unit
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
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, 10, ctx, UiHelpers.COLOR_BORDER)
            clipToOutline = true
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                posterHeight
            )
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
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(Color.WHITE)
            background = UiHelpers.roundedBg("#CC070709", 6, ctx, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2), UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 2))
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.END
            ).apply {
                setMargins(0, UiHelpers.dp(ctx, 6), UiHelpers.dp(ctx, 6), 0)
            }
        }

        frame.addView(posterView)
        frame.addView(badgeView)

        val titleView = TextView(ctx).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTypeface(typeface, Typeface.BOLD)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, UiHelpers.dp(ctx, 6), 0, 0)
        }

        val metaView = TextView(ctx).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            isSingleLine = true
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, UiHelpers.dp(ctx, 2), 0, 0)
        }

        root.addView(frame)
        root.addView(titleView)
        root.addView(metaView)

        return Holder(root, posterView, badgeView, titleView, metaView)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = items[position]
        holder.titleView.text = item.title

        val typeLabel = when (item.mediaType) {
            "anime" -> "Anime"
            "tv" -> "TV"
            else -> "Movie"
        }
        val yearStr = item.year?.toString() ?: ""
        holder.metaView.text = listOf(yearStr, typeLabel).filter { it.isNotEmpty() }.joinToString(" · ")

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
    }

    override fun getItemCount(): Int = items.size
}

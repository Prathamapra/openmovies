package com.openmovies.app

import android.net.Uri
import android.util.Base64
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.util.Locale
import java.util.concurrent.atomic.AtomicLong

object AdBlocker {

    private val AD_HOSTS = setOf(
        "popads.net",
        "popcash.net",
        "onclickalgo.com",
        "onclkds.com",
        "acscdn.com",
        "highperformanceformat.com",
        "topcreativeformat.com",
        "profitabledisplaynetwork.com",
        "profitablecpmrate.com",
        "effectivegatecpm.com",
        "adsterra.com",
        "propellerads.com",
        "hilltopads.net",
        "monetag.com",
        "exoclick.com",
        "realsrv.com",
        "tsyndicate.com",
        "histats.com",
        "mc.yandex.ru",
        "googlesyndication.com",
        "doubleclick.net",
        "adnxs.com",
        "pubmatic.com",
        "rubiconproject.com",
        "criteo.com",
        "taboola.com",
        "outbrain.com",
        "juicyads.com",
        "trafficjunky.net",
        "bidgear.com",
        "mgid.com",
        "a-ads.com",
        "coinzilla.com",
        "admaven.com",
        "pushance.com",
        "notifpush.com",
        "clickadu.com",
        "alwingulla.com",
        "bebi.com",
        "richpush.co",
        "galaksion.com",
        "evadav.com",
        "pushame.com",
        "in-page-push.com",
        "betterbanner.org",
        "cpmstar.com",
        "revcontent.com",
        "rtmark.net",
        "whos.amung.us"
    )

    private val EMBED_HOSTS = setOf(
        "vidrift.net",
        "vidrift.in",
        "multiembed.mov",
        "streamingnow.mov",
        "apiplayer.ru",
        "2embed.cc",
        "2embed.skin",
        "2embed.top",
        "vidsrc.mov",
        "vidsrc.buzz",
        "vidsrc.to",
        "vidsrc.me",
        "vidsrc.xyz",
        "vidsrc.in",
        "vidsrc.pm",
        "vidsrc.net",
        "vidsrc.icu",
        "vidsrc.vip",
        "vidsrc.pro",
        "vidsrc.nl",
        "111movies.net",
        "111movies.com",
        "streamrip.fun",
        "cloudnestra.com",
        "shadowlandschronicles.com",
        "megacloud.tv",
        "megacloud.blog",
        "megacloud.club",
        "rapid-cloud.co",
        "vidplay.site",
        "filemoon.sx",
        "streamwish.to",
        "doodstream.com",
        "dood.wf",
        "mixdrop.co",
        "embedsu.com",
        "videasy.net",
        "vidlink.pro",
        "autoembed.cc",
        "autoembed.co",
        "smashystream.com",
        "smashy.stream",
        "rivestream.org",
        "vidbinge.com",
        "warezcdn.link"
    )

    private val DOWNLOAD_FILE_REGEX = Regex(
        "\\.(mp4|mkv|webm|mov|avi|zip|srt|vtt|mobileconfig)(\\?|$)",
        RegexOption.IGNORE_CASE
    )

    private val DIRECT_MEDIA_REGEX = Regex(
        "\\.(mp4|mkv|webm|mov|m3u8|mpd)(\\?|$)",
        RegexOption.IGNORE_CASE
    )

    val blockedCounter = AtomicLong(0L)

    val POPUP_GUARD_JS: String by lazy {
        val bytes = Base64.decode("KCgpID0+IHsKICAndXNlIHN0cmljdCc7CgogIGNvbnN0IEVNQkVEX0RPTUFJTlMgPSBbInZpZHJpZnQubmV0IiwidmlkcmlmdC5pbiIsIm11bHRpZW1iZWQubW92Iiwic3RyZWFtaW5nbm93Lm1vdiIsImFwaXBsYXllci5ydSIsIjJlbWJlZC5jYyIsIjJlbWJlZC5za2luIiwiMmVtYmVkLnRvcCIsInZpZHNyYy5tb3YiLCJ2aWRzcmMuYnV6eiIsInZpZHNyYy50byIsInZpZHNyYy5tZSIsInZpZHNyYy54eXoiLCJ2aWRzcmMuaW4iLCJ2aWRzcmMucG0iLCJ2aWRzcmMubmV0Iiwidmlkc3JjLmljdSIsInZpZHNyYy52aXAiLCJ2aWRzcmMucHJvIiwidmlkc3JjLm5sIiwiMTExbW92aWVzLm5ldCIsIjExMW1vdmllcy5jb20iLCJzdHJlYW1yaXAuZnVuIiwiY2xvdWRuZXN0cmEuY29tIiwic2hhZG93bGFuZHNjaHJvbmljbGVzLmNvbSIsIm1lZ2FjbG91ZC50diIsIm1lZ2FjbG91ZC5ibG9nIiwibWVnYWNsb3VkLmNsdWIiLCJyYXBpZC1jbG91ZC5jbyIsInZpZHBsYXkuc2l0ZSIsImZpbGVtb29uLnN4Iiwic3RyZWFtd2lzaC50byIsImRvb2RzdHJlYW0uY29tIiwiZG9vZC53ZiIsIm1peGRyb3AuY28iLCJlbWJlZHN1LmNvbSIsInZpZGVhc3kubmV0IiwidmlkbGluay5wcm8iLCJhdXRvZW1iZWQuY2MiLCJhdXRvZW1iZWQuY28iLCJzbWFzaHlzdHJlYW0uY29tIiwic21hc2h5LnN0cmVhbSIsInJpdmVzdHJlYW0ub3JnIiwidmlkYmluZ2UuY29tIiwid2FyZXpjZG4ubGluayJdOwoKICBjb25zdCBob3N0TWF0Y2hlcyA9IChob3N0bmFtZSkgPT4gewogICAgaWYgKCFob3N0bmFtZSkgcmV0dXJuIGZhbHNlOwogICAgY29uc3QgaCA9IFN0cmluZyhob3N0bmFtZSkudG9Mb3dlckNhc2UoKTsKICAgIHJldHVybiBFTUJFRF9ET01BSU5TLnNvbWUoKGQpID0+IGggPT09IGQgfHwgaC5lbmRzV2l0aCgnLicgKyBkKSk7CiAgfTsKCiAgY29uc3QgcmVmZXJyZXJNYXRjaGVzID0gKCkgPT4gewogICAgdHJ5IHsKICAgICAgaWYgKCFkb2N1bWVudC5yZWZlcnJlcikgcmV0dXJuIGZhbHNlOwogICAgICByZXR1cm4gaG9zdE1hdGNoZXMobmV3IFVSTChkb2N1bWVudC5yZWZlcnJlcikuaG9zdG5hbWUpOwogICAgfSBjYXRjaCB7CiAgICAgIHJldHVybiBmYWxzZTsKICAgIH0KICB9OwoKICBjb25zdCBhbmNlc3Rvck1hdGNoZXMgPSAoKSA9PiB7CiAgICB0cnkgewogICAgICBjb25zdCBsaXN0ID0gbG9jYXRpb24uYW5jZXN0b3JPcmlnaW5zOwogICAgICBpZiAoIWxpc3QgfHwgIWxpc3QubGVuZ3RoKSByZXR1cm4gZmFsc2U7CiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGlzdC5sZW5ndGg7IGkrKykgewogICAgICAgIGNvbnN0IG9yaWdpbiA9IGxpc3RbaV07CiAgICAgICAgdHJ5IHsKICAgICAgICAgIGlmIChob3N0TWF0Y2hlcyhuZXcgVVJMKG9yaWdpbikuaG9zdG5hbWUpKSByZXR1cm4gdHJ1ZTsKICAgICAgICB9IGNhdGNoIHsKICAgICAgICAgIC8vIElnbm9yZSBpbnZhbGlkIG9yaWdpbgogICAgICAgIH0KICAgICAgfQogICAgfSBjYXRjaCB7CiAgICAgIC8vIElnbm9yZSBhbmNlc3RvciByZWFkIGVycm9ycwogICAgfQogICAgcmV0dXJuIGZhbHNlOwogIH07CgogIGlmICghZmFsc2UpIHsKICAgIGNvbnN0IHNpZ25hbElmQXBwUGFnZSA9ICgpID0+IHsKICAgICAgdHJ5IHsKICAgICAgICBpZiAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignbWV0YVtuYW1lPSJvcGVubW92aWVzLWFwcCJdJykpIHsKICAgICAgICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2RhdGEtb3Blbm1vdmllcy1ibG9ja2VyJywgJzEuMS4wJyk7CiAgICAgICAgICB3aW5kb3cuZGlzcGF0Y2hFdmVudChuZXcgQ3VzdG9tRXZlbnQoJ29wZW5tb3ZpZXMtYmxvY2tlci1yZWFkeScpKTsKICAgICAgICB9CiAgICAgIH0gY2F0Y2ggewogICAgICAgIC8vIElnbm9yZSBET00gZXJyb3JzCiAgICAgIH0KICAgIH07CiAgICBpZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnKSB7CiAgICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCBzaWduYWxJZkFwcFBhZ2UsIHsgb25jZTogdHJ1ZSB9KTsKICAgIH0gZWxzZSB7CiAgICAgIHNpZ25hbElmQXBwUGFnZSgpOwogICAgfQogIH0KCiAgaWYgKCFob3N0TWF0Y2hlcyhsb2NhdGlvbi5ob3N0bmFtZSkgJiYgIWFuY2VzdG9yTWF0Y2hlcygpICYmICFyZWZlcnJlck1hdGNoZXMoKSkgewogICAgcmV0dXJuOwogIH0KCiAgY29uc3QgdGFyZ2V0V2luID0gd2luZG93OwogIGlmICh0YXJnZXRXaW4uX19vcGVuTW92aWVzUG9wdXBHdWFyZEluc3RhbGxlZCkgcmV0dXJuOwogIHRyeSB7CiAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkodGFyZ2V0V2luLCAnX19vcGVuTW92aWVzUG9wdXBHdWFyZEluc3RhbGxlZCcsIHsKICAgICAgdmFsdWU6IHRydWUsCiAgICAgIGNvbmZpZ3VyYWJsZTogZmFsc2UsCiAgICB9KTsKICB9IGNhdGNoIHsKICAgIHRhcmdldFdpbi5fX29wZW5Nb3ZpZXNQb3B1cEd1YXJkSW5zdGFsbGVkID0gdHJ1ZTsKICB9CgogIGNvbnN0IGlzQWxsb3dlZFVybCA9IChyYXcpID0+IHsKICAgIGlmICghcmF3IHx8IHR5cGVvZiByYXcgIT09ICdzdHJpbmcnKSByZXR1cm4gZmFsc2U7CiAgICBjb25zdCB0cmltbWVkID0gcmF3LnRyaW0oKTsKICAgIGlmICghdHJpbW1lZCB8fCB0cmltbWVkID09PSAnYWJvdXQ6YmxhbmsnIHx8IHRyaW1tZWQuc3RhcnRzV2l0aCgnamF2YXNjcmlwdDonKSkgcmV0dXJuIGZhbHNlOwogICAgaWYgKHRyaW1tZWQuc3RhcnRzV2l0aCgnYmxvYjonKSkgcmV0dXJuIHRydWU7CiAgICB0cnkgewogICAgICBjb25zdCBwYXJzZWQgPSBuZXcgVVJMKHRyaW1tZWQsIGxvY2F0aW9uLmhyZWYpOwogICAgICBpZiAoL1wuKG1wNHxta3Z8d2VibXxtb3Z8bTN1OHxtcGR8c3J0fHZ0dHx6aXApKFw/fCQpL2kudGVzdChwYXJzZWQucGF0aG5hbWUpKSB7CiAgICAgICAgcmV0dXJuIHRydWU7CiAgICAgIH0KICAgICAgaWYgKHBhcnNlZC5ob3N0bmFtZS5lbmRzV2l0aCgnc3RyZWFtcmlwLmZ1bicpKSByZXR1cm4gdHJ1ZTsKICAgICAgaWYgKHBhcnNlZC5zZWFyY2hQYXJhbXMuaGFzKCdkb3dubG9hZCcpICYmIHBhcnNlZC5ob3N0bmFtZSA9PT0gbG9jYXRpb24uaG9zdG5hbWUpIHsKICAgICAgICByZXR1cm4gdHJ1ZTsKICAgICAgfQogICAgfSBjYXRjaCB7CiAgICAgIHJldHVybiBmYWxzZTsKICAgIH0KICAgIHJldHVybiBmYWxzZTsKICB9OwoKICBjb25zdCBub29wID0gKCkgPT4ge307CiAgY29uc3QgbWFrZURlY295V2luZG93ID0gKCkgPT4gewogICAgY29uc3QgZGVjb3lMb2MgPSB7CiAgICAgIGhyZWY6ICcnLAogICAgICBhc3NpZ246IG5vb3AsCiAgICAgIHJlcGxhY2U6IG5vb3AsCiAgICAgIHJlbG9hZDogbm9vcCwKICAgICAgdG9TdHJpbmc6ICgpID0+ICcnLAogICAgfTsKICAgIGNvbnN0IGRlY295RG9jID0gewogICAgICBvcGVuOiBub29wLAogICAgICB3cml0ZTogbm9vcCwKICAgICAgd3JpdGVsbjogbm9vcCwKICAgICAgY2xvc2U6IG5vb3AsCiAgICAgIGNyZWF0ZUVsZW1lbnQ6ICgpID0+ICh7fSksCiAgICAgIGJvZHk6IHt9LAogICAgICBoZWFkOiB7fSwKICAgIH07CiAgICByZXR1cm4gewogICAgICBjbG9zZWQ6IGZhbHNlLAogICAgICBvcGVuZXI6IG51bGwsCiAgICAgIGZvY3VzOiBub29wLAogICAgICBibHVyOiBub29wLAogICAgICBjbG9zZTogbm9vcCwKICAgICAgcG9zdE1lc3NhZ2U6IG5vb3AsCiAgICAgIGxvY2F0aW9uOiBkZWNveUxvYywKICAgICAgZG9jdW1lbnQ6IGRlY295RG9jLAogICAgICBtb3ZlVG86IG5vb3AsCiAgICAgIHJlc2l6ZVRvOiBub29wLAogICAgICBzY3JvbGxUbzogbm9vcCwKICAgIH07CiAgfTsKCiAgY29uc3Qgb3JpZ2luYWxPcGVuID0gdGFyZ2V0V2luLm9wZW47CiAgY29uc3QgZ3VhcmRlZE9wZW4gPSBmdW5jdGlvbiAodXJsLCB0YXJnZXQsIGZlYXR1cmVzKSB7CiAgICBpZiAodHlwZW9mIHVybCA9PT0gJ3N0cmluZycgJiYgaXNBbGxvd2VkVXJsKHVybCkpIHsKICAgICAgcmV0dXJuIG9yaWdpbmFsT3Blbi5jYWxsKHRhcmdldFdpbiwgdXJsLCB0YXJnZXQsIGZlYXR1cmVzKTsKICAgIH0KICAgIHJldHVybiBtYWtlRGVjb3lXaW5kb3coKTsKICB9OwoKICB0cnkgewogICAgT2JqZWN0LmRlZmluZVByb3BlcnR5KHRhcmdldFdpbiwgJ29wZW4nLCB7CiAgICAgIGdldDogKCkgPT4gZ3VhcmRlZE9wZW4sCiAgICAgIHNldDogbm9vcCwKICAgICAgY29uZmlndXJhYmxlOiB0cnVlLAogICAgfSk7CiAgfSBjYXRjaCB7CiAgICB0cnkgewogICAgICB0YXJnZXRXaW4ub3BlbiA9IGd1YXJkZWRPcGVuOwogICAgfSBjYXRjaCB7CiAgICAgIC8vIElnbm9yZSBsb2NrZWQgd2luZG93Lm9wZW4KICAgIH0KICB9CgogIHRyeSB7CiAgICBpZiAodGFyZ2V0V2luLldpbmRvdyAmJiB0YXJnZXRXaW4uV2luZG93LnByb3RvdHlwZSkgewogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkodGFyZ2V0V2luLldpbmRvdy5wcm90b3R5cGUsICdvcGVuJywgewogICAgICAgIHZhbHVlOiBndWFyZGVkT3BlbiwKICAgICAgICB3cml0YWJsZTogZmFsc2UsCiAgICAgICAgY29uZmlndXJhYmxlOiB0cnVlLAogICAgICB9KTsKICAgIH0KICB9IGNhdGNoIHsKICAgIC8vIElnbm9yZSBwcm90b3R5cGUgbG9jawogIH0KCiAgdHJ5IHsKICAgIGNvbnN0IGFuY2hvclByb3RvID0gdGFyZ2V0V2luLkhUTUxBbmNob3JFbGVtZW50ICYmIHRhcmdldFdpbi5IVE1MQW5jaG9yRWxlbWVudC5wcm90b3R5cGU7CiAgICBpZiAoYW5jaG9yUHJvdG8gJiYgYW5jaG9yUHJvdG8uY2xpY2spIHsKICAgICAgY29uc3Qgb3JpZ2luYWxBbmNob3JDbGljayA9IGFuY2hvclByb3RvLmNsaWNrOwogICAgICBhbmNob3JQcm90by5jbGljayA9IGZ1bmN0aW9uICgpIHsKICAgICAgICBjb25zdCBocmVmID0gdGhpcy5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSB8fCB0aGlzLmhyZWYgfHwgJyc7CiAgICAgICAgY29uc3QgdGd0ID0gKHRoaXMudGFyZ2V0IHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgIGNvbnN0IGlzRG93bmxvYWQgPSB0aGlzLmhhc0F0dHJpYnV0ZSgnZG93bmxvYWQnKSB8fCBpc0FsbG93ZWRVcmwoaHJlZik7CiAgICAgICAgaWYgKCFpc0Rvd25sb2FkICYmICh0Z3QgPT09ICdfYmxhbmsnIHx8ICh0Z3QgJiYgdGd0ICE9PSAnX3NlbGYnKSkpIHsKICAgICAgICAgIHJldHVybjsKICAgICAgICB9CiAgICAgICAgcmV0dXJuIG9yaWdpbmFsQW5jaG9yQ2xpY2suYXBwbHkodGhpcywgYXJndW1lbnRzKTsKICAgICAgfTsKICAgIH0KICB9IGNhdGNoIHsKICAgIC8vIElnbm9yZSBhbmNob3IgcHJvdG90eXBlIGVycm9ycwogIH0KCiAgdHJ5IHsKICAgIGNvbnN0IGZvcm1Qcm90byA9IHRhcmdldFdpbi5IVE1MRm9ybUVsZW1lbnQgJiYgdGFyZ2V0V2luLkhUTUxGb3JtRWxlbWVudC5wcm90b3R5cGU7CiAgICBpZiAoZm9ybVByb3RvICYmIGZvcm1Qcm90by5zdWJtaXQpIHsKICAgICAgY29uc3Qgb3JpZ2luYWxGb3JtU3VibWl0ID0gZm9ybVByb3RvLnN1Ym1pdDsKICAgICAgZm9ybVByb3RvLnN1Ym1pdCA9IGZ1bmN0aW9uICgpIHsKICAgICAgICBjb25zdCB0Z3QgPSAodGhpcy50YXJnZXQgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgY29uc3QgYWN0aW9uID0gdGhpcy5nZXRBdHRyaWJ1dGUoJ2FjdGlvbicpIHx8IHRoaXMuYWN0aW9uIHx8ICcnOwogICAgICAgIGlmICh0Z3QgPT09ICdfYmxhbmsnICYmICFpc0FsbG93ZWRVcmwoYWN0aW9uKSkgewogICAgICAgICAgcmV0dXJuOwogICAgICAgIH0KICAgICAgICByZXR1cm4gb3JpZ2luYWxGb3JtU3VibWl0LmFwcGx5KHRoaXMsIGFyZ3VtZW50cyk7CiAgICAgIH07CiAgICB9CiAgfSBjYXRjaCB7CiAgICAvLyBJZ25vcmUgZm9ybSBwcm90b3R5cGUgZXJyb3JzCiAgfQoKICBjb25zdCBibG9ja0JsYW5rTGlua0V2ZW50ID0gKGUpID0+IHsKICAgIGNvbnN0IGVsID0gZS50YXJnZXQgJiYgZS50YXJnZXQuY2xvc2VzdCA/IGUudGFyZ2V0LmNsb3Nlc3QoJ2EnKSA6IG51bGw7CiAgICBpZiAoIWVsKSByZXR1cm47CiAgICBjb25zdCBocmVmID0gZWwuZ2V0QXR0cmlidXRlKCdocmVmJykgfHwgZWwuaHJlZiB8fCAnJzsKICAgIGNvbnN0IHRndCA9IChlbC50YXJnZXQgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICBpZiAoZWwuaGFzQXR0cmlidXRlKCdkb3dubG9hZCcpIHx8IGlzQWxsb3dlZFVybChocmVmKSkgcmV0dXJuOwogICAgaWYgKHRndCA9PT0gJ19ibGFuaycgfHwgKHRndCAmJiB0Z3QgIT09ICdfc2VsZicpKSB7CiAgICAgIGUucHJldmVudERlZmF1bHQoKTsKICAgICAgZS5zdG9wSW1tZWRpYXRlUHJvcGFnYXRpb24oKTsKICAgICAgcmV0dXJuOwogICAgfQogICAgdHJ5IHsKICAgICAgY29uc3QgbGlua0hvc3QgPSBocmVmID8gbmV3IFVSTChocmVmLCBsb2NhdGlvbi5ocmVmKS5ob3N0bmFtZSA6ICcnOwogICAgICBpZiAobGlua0hvc3QgJiYgbGlua0hvc3QgIT09IGxvY2F0aW9uLmhvc3RuYW1lICYmICFob3N0TWF0Y2hlcyhsaW5rSG9zdCkpIHsKICAgICAgICBjb25zdCBzdHlsZSA9IHRhcmdldFdpbi5nZXRDb21wdXRlZFN0eWxlID8gdGFyZ2V0V2luLmdldENvbXB1dGVkU3R5bGUoZWwpIDogbnVsbDsKICAgICAgICBpZiAoCiAgICAgICAgICBzdHlsZSAmJgogICAgICAgICAgKHN0eWxlLnBvc2l0aW9uID09PSAnZml4ZWQnIHx8IHN0eWxlLnBvc2l0aW9uID09PSAnYWJzb2x1dGUnKSAmJgogICAgICAgICAgKHBhcnNlSW50KHN0eWxlLnpJbmRleCB8fCAnMCcsIDEwKSA+IDEwIHx8IHN0eWxlLm9wYWNpdHkgPT09ICcwJykKICAgICAgICApIHsKICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTsKICAgICAgICAgIGUuc3RvcEltbWVkaWF0ZVByb3BhZ2F0aW9uKCk7CiAgICAgICAgfQogICAgICB9CiAgICB9IGNhdGNoIHsKICAgICAgLy8gSWdub3JlIFVSTCBwYXJzZSBlcnJvcgogICAgfQogIH07CgogIHRhcmdldFdpbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGJsb2NrQmxhbmtMaW5rRXZlbnQsIHRydWUpOwogIHRhcmdldFdpbi5hZGRFdmVudExpc3RlbmVyKCdhdXhjbGljaycsIGJsb2NrQmxhbmtMaW5rRXZlbnQsIHRydWUpOwp9KSgpOwo=", Base64.DEFAULT)
        String(bytes, Charsets.UTF_8)
    }

    private fun isHostBlocked(uri: Uri?): Boolean {
        val host = uri?.host?.lowercase(Locale.US) ?: return false
        return AD_HOSTS.any { bad ->
            host == bad || host.endsWith(".$bad")
        }
    }

    fun shouldBlockRequest(uri: Uri?): Boolean {
        val blocked = isHostBlocked(uri)
        if (blocked) {
            blockedCounter.incrementAndGet()
        }
        return blocked
    }

    fun isAllowedNavigationHost(host: String?): Boolean {
        val clean = host?.lowercase(Locale.US) ?: return false
        return EMBED_HOSTS.any { allowed ->
            clean == allowed || clean.endsWith(".$allowed")
        }
    }

    fun isDownloadableFileUrl(uri: Uri?): Boolean {
        if (uri == null) return false
        val path = uri.path ?: ""
        return DOWNLOAD_FILE_REGEX.containsMatchIn(path)
    }

    fun isDirectMediaStreamUrl(uri: Uri?): Boolean {
        if (uri == null) return false
        val scheme = uri.scheme?.lowercase(Locale.US) ?: ""
        if (scheme != "http" && scheme != "https") return false
        if (isHostBlocked(uri)) return false
        val path = uri.path ?: ""
        return DIRECT_MEDIA_REGEX.containsMatchIn(path)
    }

    fun emptyResponse(): WebResourceResponse {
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

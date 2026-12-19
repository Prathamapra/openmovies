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
        "whos.amung.us",
        "google-analytics.com",
        "googletagmanager.com",
        "analytics.google.com",
        "static.cloudflareinsights.com",
        "beacon.cloudflare.com",
        "sentry.io",
        "browser.sentry-cdn.com",
        "hotjar.com",
        "clarity.ms",
        "amplitude.com",
        "mixpanel.com",
        "segment.io",
        "segment.com",
        "fingerprintjs.com",
        "fpjs.io",
        "openfpcdn.io",
        "fullstory.com",
        "bugsnag.com",
        "scorecardresearch.com",
        "quantserve.com",
        "matomo.cloud",
        "plausible.io",
        "yandex.ru",
        "facebook.net",
        "connect.facebook.net",
        "bat.bing.com",
        "pixel.advertising.com"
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
        val bytes = Base64.decode("KCgpID0+IHsKICAndXNlIHN0cmljdCc7CgogIGNvbnN0IEVNQkVEX0RPTUFJTlMgPSBbInZpZHJpZnQubmV0IiwidmlkcmlmdC5pbiIsIm11bHRpZW1iZWQubW92Iiwic3RyZWFtaW5nbm93Lm1vdiIsImFwaXBsYXllci5ydSIsIjJlbWJlZC5jYyIsIjJlbWJlZC5za2luIiwiMmVtYmVkLnRvcCIsInZpZHNyYy5tb3YiLCJ2aWRzcmMuYnV6eiIsInZpZHNyYy50byIsInZpZHNyYy5tZSIsInZpZHNyYy54eXoiLCJ2aWRzcmMuaW4iLCJ2aWRzcmMucG0iLCJ2aWRzcmMubmV0Iiwidmlkc3JjLmljdSIsInZpZHNyYy52aXAiLCJ2aWRzcmMucHJvIiwidmlkc3JjLm5sIiwiMTExbW92aWVzLm5ldCIsIjExMW1vdmllcy5jb20iLCJzdHJlYW1yaXAuZnVuIiwiY2xvdWRuZXN0cmEuY29tIiwic2hhZG93bGFuZHNjaHJvbmljbGVzLmNvbSIsIm1lZ2FjbG91ZC50diIsIm1lZ2FjbG91ZC5ibG9nIiwibWVnYWNsb3VkLmNsdWIiLCJyYXBpZC1jbG91ZC5jbyIsInZpZHBsYXkuc2l0ZSIsImZpbGVtb29uLnN4Iiwic3RyZWFtd2lzaC50byIsImRvb2RzdHJlYW0uY29tIiwiZG9vZC53ZiIsIm1peGRyb3AuY28iLCJlbWJlZHN1LmNvbSIsInZpZGVhc3kubmV0IiwidmlkbGluay5wcm8iLCJhdXRvZW1iZWQuY2MiLCJhdXRvZW1iZWQuY28iLCJzbWFzaHlzdHJlYW0uY29tIiwic21hc2h5LnN0cmVhbSIsInJpdmVzdHJlYW0ub3JnIiwidmlkYmluZ2UuY29tIiwid2FyZXpjZG4ubGluayJdOwoKICBjb25zdCBob3N0TWF0Y2hlcyA9IChob3N0bmFtZSkgPT4gewogICAgaWYgKCFob3N0bmFtZSkgcmV0dXJuIGZhbHNlOwogICAgY29uc3QgaCA9IFN0cmluZyhob3N0bmFtZSkudG9Mb3dlckNhc2UoKTsKICAgIHJldHVybiBFTUJFRF9ET01BSU5TLnNvbWUoKGQpID0+IGggPT09IGQgfHwgaC5lbmRzV2l0aCgnLicgKyBkKSk7CiAgfTsKCiAgY29uc3QgcmVmZXJyZXJNYXRjaGVzID0gKCkgPT4gewogICAgdHJ5IHsKICAgICAgaWYgKCFkb2N1bWVudC5yZWZlcnJlcikgcmV0dXJuIGZhbHNlOwogICAgICByZXR1cm4gaG9zdE1hdGNoZXMobmV3IFVSTChkb2N1bWVudC5yZWZlcnJlcikuaG9zdG5hbWUpOwogICAgfSBjYXRjaCB7CiAgICAgIHJldHVybiBmYWxzZTsKICAgIH0KICB9OwoKICBjb25zdCBhbmNlc3Rvck1hdGNoZXMgPSAoKSA9PiB7CiAgICB0cnkgewogICAgICBjb25zdCBsaXN0ID0gbG9jYXRpb24uYW5jZXN0b3JPcmlnaW5zOwogICAgICBpZiAoIWxpc3QgfHwgIWxpc3QubGVuZ3RoKSByZXR1cm4gZmFsc2U7CiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGlzdC5sZW5ndGg7IGkrKykgewogICAgICAgIGNvbnN0IG9yaWdpbiA9IGxpc3RbaV07CiAgICAgICAgdHJ5IHsKICAgICAgICAgIGlmIChob3N0TWF0Y2hlcyhuZXcgVVJMKG9yaWdpbikuaG9zdG5hbWUpKSByZXR1cm4gdHJ1ZTsKICAgICAgICB9IGNhdGNoIHsKICAgICAgICAgIC8vIElnbm9yZSBpbnZhbGlkIG9yaWdpbgogICAgICAgIH0KICAgICAgfQogICAgfSBjYXRjaCB7CiAgICAgIC8vIElnbm9yZSBhbmNlc3RvciByZWFkIGVycm9ycwogICAgfQogICAgcmV0dXJuIGZhbHNlOwogIH07CgogIGlmICghZmFsc2UpIHsKICAgIGNvbnN0IHNpZ25hbElmQXBwUGFnZSA9ICgpID0+IHsKICAgICAgdHJ5IHsKICAgICAgICBpZiAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignbWV0YVtuYW1lPSJvcGVubW92aWVzLWFwcCJdJykpIHsKICAgICAgICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2RhdGEtb3Blbm1vdmllcy1ibG9ja2VyJywgJzEuMS4wJyk7CiAgICAgICAgICB3aW5kb3cuZGlzcGF0Y2hFdmVudChuZXcgQ3VzdG9tRXZlbnQoJ29wZW5tb3ZpZXMtYmxvY2tlci1yZWFkeScpKTsKICAgICAgICB9CiAgICAgIH0gY2F0Y2ggewogICAgICAgIC8vIElnbm9yZSBET00gZXJyb3JzCiAgICAgIH0KICAgIH07CiAgICBpZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnKSB7CiAgICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCBzaWduYWxJZkFwcFBhZ2UsIHsgb25jZTogdHJ1ZSB9KTsKICAgIH0gZWxzZSB7CiAgICAgIHNpZ25hbElmQXBwUGFnZSgpOwogICAgfQogIH0KCiAgaWYgKCFob3N0TWF0Y2hlcyhsb2NhdGlvbi5ob3N0bmFtZSkgJiYgIWFuY2VzdG9yTWF0Y2hlcygpICYmICFyZWZlcnJlck1hdGNoZXMoKSkgewogICAgcmV0dXJuOwogIH0KCiAgY29uc3QgdGFyZ2V0V2luID0gd2luZG93OwogIGlmICh0YXJnZXRXaW4uX19vcGVuTW92aWVzUG9wdXBHdWFyZEluc3RhbGxlZCkgcmV0dXJuOwogIHRyeSB7CiAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkodGFyZ2V0V2luLCAnX19vcGVuTW92aWVzUG9wdXBHdWFyZEluc3RhbGxlZCcsIHsKICAgICAgdmFsdWU6IHRydWUsCiAgICAgIGNvbmZpZ3VyYWJsZTogZmFsc2UsCiAgICB9KTsKICB9IGNhdGNoIHsKICAgIHRhcmdldFdpbi5fX29wZW5Nb3ZpZXNQb3B1cEd1YXJkSW5zdGFsbGVkID0gdHJ1ZTsKICB9CgogIC8vIFByaXZhY3kgU2hpZWxkOiBoaWRlIHJlZmVycmVyLCBkcm9wIGFuYWx5dGljcyBiZWFjb25zLCBhbmQgcmV0dXJuIGdlbmVyaWMgbm9uLWlkZW50aWZ5aW5nIGRldmljZSB2YWx1ZXMKICB0cnkgewogICAgT2JqZWN0LmRlZmluZVByb3BlcnR5KHRhcmdldFdpbi5kb2N1bWVudCwgJ3JlZmVycmVyJywgewogICAgICBnZXQ6ICgpID0+ICcnLAogICAgICBjb25maWd1cmFibGU6IHRydWUsCiAgICB9KTsKICB9IGNhdGNoIHsKICAgIC8vIElnbm9yZSBsb2NrZWQgcmVmZXJyZXIgcHJvcGVydHkKICB9CgogIHRyeSB7CiAgICBpZiAodGFyZ2V0V2luLm5hdmlnYXRvcikgewogICAgICBjb25zdCBuYXZQcm90byA9IE9iamVjdC5nZXRQcm90b3R5cGVPZih0YXJnZXRXaW4ubmF2aWdhdG9yKSB8fCB0YXJnZXRXaW4ubmF2aWdhdG9yOwogICAgICBjb25zdCBzYWZlRGVmaW5lID0gKG9iaiwgcHJvcCwgZ2V0dGVyKSA9PiB7CiAgICAgICAgdHJ5IHsKICAgICAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eShvYmosIHByb3AsIHsgZ2V0OiBnZXR0ZXIsIGNvbmZpZ3VyYWJsZTogdHJ1ZSB9KTsKICAgICAgICB9IGNhdGNoIHsKICAgICAgICAgIHRyeSB7CiAgICAgICAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eSh0YXJnZXRXaW4ubmF2aWdhdG9yLCBwcm9wLCB7IGdldDogZ2V0dGVyLCBjb25maWd1cmFibGU6IHRydWUgfSk7CiAgICAgICAgICB9IGNhdGNoIHsKICAgICAgICAgICAgLy8gSWdub3JlIGxvY2tlZCBuYXZpZ2F0b3IgcHJvcGVydHkKICAgICAgICAgIH0KICAgICAgICB9CiAgICAgIH07CgogICAgICBzYWZlRGVmaW5lKG5hdlByb3RvLCAnZG9Ob3RUcmFjaycsICgpID0+ICcxJyk7CiAgICAgIHNhZmVEZWZpbmUobmF2UHJvdG8sICdnbG9iYWxQcml2YWN5Q29udHJvbCcsICgpID0+IHRydWUpOwogICAgICBzYWZlRGVmaW5lKG5hdlByb3RvLCAnZGV2aWNlTWVtb3J5JywgKCkgPT4gNCk7CiAgICAgIHNhZmVEZWZpbmUobmF2UHJvdG8sICdoYXJkd2FyZUNvbmN1cnJlbmN5JywgKCkgPT4gNCk7CiAgICAgIHNhZmVEZWZpbmUobmF2UHJvdG8sICdsYW5ndWFnZScsICgpID0+ICdlbi1VUycpOwogICAgICBzYWZlRGVmaW5lKG5hdlByb3RvLCAnbGFuZ3VhZ2VzJywgKCkgPT4gWydlbi1VUycsICdlbiddKTsKCiAgICAgIHRyeSB7CiAgICAgICAgdGFyZ2V0V2luLm5hdmlnYXRvci5zZW5kQmVhY29uID0gKCkgPT4gdHJ1ZTsKICAgICAgfSBjYXRjaCB7CiAgICAgICAgLy8gSWdub3JlIGxvY2tlZCBzZW5kQmVhY29uCiAgICAgIH0KCiAgICAgIGlmICh0eXBlb2YgdGFyZ2V0V2luLm5hdmlnYXRvci5nZXRCYXR0ZXJ5ID09PSAnZnVuY3Rpb24nKSB7CiAgICAgICAgdHJ5IHsKICAgICAgICAgIHRhcmdldFdpbi5uYXZpZ2F0b3IuZ2V0QmF0dGVyeSA9ICgpID0+CiAgICAgICAgICAgIFByb21pc2UucmVzb2x2ZSh7CiAgICAgICAgICAgICAgY2hhcmdpbmc6IHRydWUsCiAgICAgICAgICAgICAgY2hhcmdpbmdUaW1lOiAwLAogICAgICAgICAgICAgIGRpc2NoYXJnaW5nVGltZTogSW5maW5pdHksCiAgICAgICAgICAgICAgbGV2ZWw6IDEsCiAgICAgICAgICAgICAgYWRkRXZlbnRMaXN0ZW5lcjogKCkgPT4ge30sCiAgICAgICAgICAgICAgcmVtb3ZlRXZlbnRMaXN0ZW5lcjogKCkgPT4ge30sCiAgICAgICAgICAgIH0pOwogICAgICAgIH0gY2F0Y2ggewogICAgICAgICAgLy8gSWdub3JlIGxvY2tlZCBnZXRCYXR0ZXJ5CiAgICAgICAgfQogICAgICB9CgogICAgICBpZiAodGFyZ2V0V2luLm5hdmlnYXRvci5jbGlwYm9hcmQpIHsKICAgICAgICB0cnkgewogICAgICAgICAgdGFyZ2V0V2luLm5hdmlnYXRvci5jbGlwYm9hcmQucmVhZFRleHQgPSAoKSA9PiBQcm9taXNlLnJlc29sdmUoJycpOwogICAgICAgICAgdGFyZ2V0V2luLm5hdmlnYXRvci5jbGlwYm9hcmQucmVhZCA9ICgpID0+IFByb21pc2UucmVzb2x2ZShbXSk7CiAgICAgICAgfSBjYXRjaCB7CiAgICAgICAgICAvLyBJZ25vcmUgbG9ja2VkIGNsaXBib2FyZAogICAgICAgIH0KICAgICAgfQogICAgfQogIH0gY2F0Y2ggewogICAgLy8gSWdub3JlIHByaXZhY3kgc2hpZWxkIG92ZXJyaWRlIGVycm9ycwogIH0KCiAgY29uc3QgaXNBbGxvd2VkVXJsID0gKHJhdykgPT4gewogICAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ3N0cmluZycpIHJldHVybiBmYWxzZTsKICAgIGNvbnN0IHRyaW1tZWQgPSByYXcudHJpbSgpOwogICAgaWYgKCF0cmltbWVkIHx8IHRyaW1tZWQgPT09ICdhYm91dDpibGFuaycgfHwgdHJpbW1lZC5zdGFydHNXaXRoKCdqYXZhc2NyaXB0OicpKSByZXR1cm4gZmFsc2U7CiAgICBpZiAodHJpbW1lZC5zdGFydHNXaXRoKCdibG9iOicpKSByZXR1cm4gdHJ1ZTsKICAgIHRyeSB7CiAgICAgIGNvbnN0IHBhcnNlZCA9IG5ldyBVUkwodHJpbW1lZCwgbG9jYXRpb24uaHJlZik7CiAgICAgIGlmICgvXC4obXA0fG1rdnx3ZWJtfG1vdnxtM3U4fG1wZHxzcnR8dnR0fHppcCkoXD98JCkvaS50ZXN0KHBhcnNlZC5wYXRobmFtZSkpIHsKICAgICAgICByZXR1cm4gdHJ1ZTsKICAgICAgfQogICAgICBpZiAocGFyc2VkLmhvc3RuYW1lLmVuZHNXaXRoKCdzdHJlYW1yaXAuZnVuJykpIHJldHVybiB0cnVlOwogICAgICBpZiAocGFyc2VkLnNlYXJjaFBhcmFtcy5oYXMoJ2Rvd25sb2FkJykgJiYgcGFyc2VkLmhvc3RuYW1lID09PSBsb2NhdGlvbi5ob3N0bmFtZSkgewogICAgICAgIHJldHVybiB0cnVlOwogICAgICB9CiAgICB9IGNhdGNoIHsKICAgICAgcmV0dXJuIGZhbHNlOwogICAgfQogICAgcmV0dXJuIGZhbHNlOwogIH07CgogIGNvbnN0IG5vb3AgPSAoKSA9PiB7fTsKICBjb25zdCBtYWtlRGVjb3lXaW5kb3cgPSAoKSA9PiB7CiAgICBjb25zdCBkZWNveUxvYyA9IHsKICAgICAgaHJlZjogJycsCiAgICAgIGFzc2lnbjogbm9vcCwKICAgICAgcmVwbGFjZTogbm9vcCwKICAgICAgcmVsb2FkOiBub29wLAogICAgICB0b1N0cmluZzogKCkgPT4gJycsCiAgICB9OwogICAgY29uc3QgZGVjb3lEb2MgPSB7CiAgICAgIG9wZW46IG5vb3AsCiAgICAgIHdyaXRlOiBub29wLAogICAgICB3cml0ZWxuOiBub29wLAogICAgICBjbG9zZTogbm9vcCwKICAgICAgY3JlYXRlRWxlbWVudDogKCkgPT4gKHt9KSwKICAgICAgYm9keToge30sCiAgICAgIGhlYWQ6IHt9LAogICAgfTsKICAgIHJldHVybiB7CiAgICAgIGNsb3NlZDogZmFsc2UsCiAgICAgIG9wZW5lcjogbnVsbCwKICAgICAgZm9jdXM6IG5vb3AsCiAgICAgIGJsdXI6IG5vb3AsCiAgICAgIGNsb3NlOiBub29wLAogICAgICBwb3N0TWVzc2FnZTogbm9vcCwKICAgICAgbG9jYXRpb246IGRlY295TG9jLAogICAgICBkb2N1bWVudDogZGVjb3lEb2MsCiAgICAgIG1vdmVUbzogbm9vcCwKICAgICAgcmVzaXplVG86IG5vb3AsCiAgICAgIHNjcm9sbFRvOiBub29wLAogICAgfTsKICB9OwoKICBjb25zdCBvcmlnaW5hbE9wZW4gPSB0YXJnZXRXaW4ub3BlbjsKICBjb25zdCBndWFyZGVkT3BlbiA9IGZ1bmN0aW9uICh1cmwsIHRhcmdldCwgZmVhdHVyZXMpIHsKICAgIGlmICh0eXBlb2YgdXJsID09PSAnc3RyaW5nJyAmJiBpc0FsbG93ZWRVcmwodXJsKSkgewogICAgICByZXR1cm4gb3JpZ2luYWxPcGVuLmNhbGwodGFyZ2V0V2luLCB1cmwsIHRhcmdldCwgZmVhdHVyZXMpOwogICAgfQogICAgcmV0dXJuIG1ha2VEZWNveVdpbmRvdygpOwogIH07CgogIHRyeSB7CiAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkodGFyZ2V0V2luLCAnb3BlbicsIHsKICAgICAgZ2V0OiAoKSA9PiBndWFyZGVkT3BlbiwKICAgICAgc2V0OiBub29wLAogICAgICBjb25maWd1cmFibGU6IHRydWUsCiAgICB9KTsKICB9IGNhdGNoIHsKICAgIHRyeSB7CiAgICAgIHRhcmdldFdpbi5vcGVuID0gZ3VhcmRlZE9wZW47CiAgICB9IGNhdGNoIHsKICAgICAgLy8gSWdub3JlIGxvY2tlZCB3aW5kb3cub3BlbgogICAgfQogIH0KCiAgdHJ5IHsKICAgIGlmICh0YXJnZXRXaW4uV2luZG93ICYmIHRhcmdldFdpbi5XaW5kb3cucHJvdG90eXBlKSB7CiAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eSh0YXJnZXRXaW4uV2luZG93LnByb3RvdHlwZSwgJ29wZW4nLCB7CiAgICAgICAgdmFsdWU6IGd1YXJkZWRPcGVuLAogICAgICAgIHdyaXRhYmxlOiBmYWxzZSwKICAgICAgICBjb25maWd1cmFibGU6IHRydWUsCiAgICAgIH0pOwogICAgfQogIH0gY2F0Y2ggewogICAgLy8gSWdub3JlIHByb3RvdHlwZSBsb2NrCiAgfQoKICB0cnkgewogICAgY29uc3QgYW5jaG9yUHJvdG8gPSB0YXJnZXRXaW4uSFRNTEFuY2hvckVsZW1lbnQgJiYgdGFyZ2V0V2luLkhUTUxBbmNob3JFbGVtZW50LnByb3RvdHlwZTsKICAgIGlmIChhbmNob3JQcm90byAmJiBhbmNob3JQcm90by5jbGljaykgewogICAgICBjb25zdCBvcmlnaW5hbEFuY2hvckNsaWNrID0gYW5jaG9yUHJvdG8uY2xpY2s7CiAgICAgIGFuY2hvclByb3RvLmNsaWNrID0gZnVuY3Rpb24gKCkgewogICAgICAgIGNvbnN0IGhyZWYgPSB0aGlzLmdldEF0dHJpYnV0ZSgnaHJlZicpIHx8IHRoaXMuaHJlZiB8fCAnJzsKICAgICAgICBjb25zdCB0Z3QgPSAodGhpcy50YXJnZXQgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgY29uc3QgaXNEb3dubG9hZCA9IHRoaXMuaGFzQXR0cmlidXRlKCdkb3dubG9hZCcpIHx8IGlzQWxsb3dlZFVybChocmVmKTsKICAgICAgICBpZiAoIWlzRG93bmxvYWQgJiYgKHRndCA9PT0gJ19ibGFuaycgfHwgKHRndCAmJiB0Z3QgIT09ICdfc2VsZicpKSkgewogICAgICAgICAgcmV0dXJuOwogICAgICAgIH0KICAgICAgICByZXR1cm4gb3JpZ2luYWxBbmNob3JDbGljay5hcHBseSh0aGlzLCBhcmd1bWVudHMpOwogICAgICB9OwogICAgfQogIH0gY2F0Y2ggewogICAgLy8gSWdub3JlIGFuY2hvciBwcm90b3R5cGUgZXJyb3JzCiAgfQoKICB0cnkgewogICAgY29uc3QgZm9ybVByb3RvID0gdGFyZ2V0V2luLkhUTUxGb3JtRWxlbWVudCAmJiB0YXJnZXRXaW4uSFRNTEZvcm1FbGVtZW50LnByb3RvdHlwZTsKICAgIGlmIChmb3JtUHJvdG8gJiYgZm9ybVByb3RvLnN1Ym1pdCkgewogICAgICBjb25zdCBvcmlnaW5hbEZvcm1TdWJtaXQgPSBmb3JtUHJvdG8uc3VibWl0OwogICAgICBmb3JtUHJvdG8uc3VibWl0ID0gZnVuY3Rpb24gKCkgewogICAgICAgIGNvbnN0IHRndCA9ICh0aGlzLnRhcmdldCB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBjb25zdCBhY3Rpb24gPSB0aGlzLmdldEF0dHJpYnV0ZSgnYWN0aW9uJykgfHwgdGhpcy5hY3Rpb24gfHwgJyc7CiAgICAgICAgaWYgKHRndCA9PT0gJ19ibGFuaycgJiYgIWlzQWxsb3dlZFVybChhY3Rpb24pKSB7CiAgICAgICAgICByZXR1cm47CiAgICAgICAgfQogICAgICAgIHJldHVybiBvcmlnaW5hbEZvcm1TdWJtaXQuYXBwbHkodGhpcywgYXJndW1lbnRzKTsKICAgICAgfTsKICAgIH0KICB9IGNhdGNoIHsKICAgIC8vIElnbm9yZSBmb3JtIHByb3RvdHlwZSBlcnJvcnMKICB9CgogIGNvbnN0IGJsb2NrQmxhbmtMaW5rRXZlbnQgPSAoZSkgPT4gewogICAgY29uc3QgZWwgPSBlLnRhcmdldCAmJiBlLnRhcmdldC5jbG9zZXN0ID8gZS50YXJnZXQuY2xvc2VzdCgnYScpIDogbnVsbDsKICAgIGlmICghZWwpIHJldHVybjsKICAgIGNvbnN0IGhyZWYgPSBlbC5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSB8fCBlbC5ocmVmIHx8ICcnOwogICAgY29uc3QgdGd0ID0gKGVsLnRhcmdldCB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgIGlmIChlbC5oYXNBdHRyaWJ1dGUoJ2Rvd25sb2FkJykgfHwgaXNBbGxvd2VkVXJsKGhyZWYpKSByZXR1cm47CiAgICBpZiAodGd0ID09PSAnX2JsYW5rJyB8fCAodGd0ICYmIHRndCAhPT0gJ19zZWxmJykpIHsKICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpOwogICAgICBlLnN0b3BJbW1lZGlhdGVQcm9wYWdhdGlvbigpOwogICAgICByZXR1cm47CiAgICB9CiAgICB0cnkgewogICAgICBjb25zdCBsaW5rSG9zdCA9IGhyZWYgPyBuZXcgVVJMKGhyZWYsIGxvY2F0aW9uLmhyZWYpLmhvc3RuYW1lIDogJyc7CiAgICAgIGlmIChsaW5rSG9zdCAmJiBsaW5rSG9zdCAhPT0gbG9jYXRpb24uaG9zdG5hbWUgJiYgIWhvc3RNYXRjaGVzKGxpbmtIb3N0KSkgewogICAgICAgIGNvbnN0IHN0eWxlID0gdGFyZ2V0V2luLmdldENvbXB1dGVkU3R5bGUgPyB0YXJnZXRXaW4uZ2V0Q29tcHV0ZWRTdHlsZShlbCkgOiBudWxsOwogICAgICAgIGlmICgKICAgICAgICAgIHN0eWxlICYmCiAgICAgICAgICAoc3R5bGUucG9zaXRpb24gPT09ICdmaXhlZCcgfHwgc3R5bGUucG9zaXRpb24gPT09ICdhYnNvbHV0ZScpICYmCiAgICAgICAgICAocGFyc2VJbnQoc3R5bGUuekluZGV4IHx8ICcwJywgMTApID4gMTAgfHwgc3R5bGUub3BhY2l0eSA9PT0gJzAnKQogICAgICAgICkgewogICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpOwogICAgICAgICAgZS5zdG9wSW1tZWRpYXRlUHJvcGFnYXRpb24oKTsKICAgICAgICB9CiAgICAgIH0KICAgIH0gY2F0Y2ggewogICAgICAvLyBJZ25vcmUgVVJMIHBhcnNlIGVycm9yCiAgICB9CiAgfTsKCiAgdGFyZ2V0V2luLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgYmxvY2tCbGFua0xpbmtFdmVudCwgdHJ1ZSk7CiAgdGFyZ2V0V2luLmFkZEV2ZW50TGlzdGVuZXIoJ2F1eGNsaWNrJywgYmxvY2tCbGFua0xpbmtFdmVudCwgdHJ1ZSk7Cn0pKCk7Cg==", Base64.DEFAULT)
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

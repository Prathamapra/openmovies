package com.openmovies.app

import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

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

    private val DOWNLOAD_EXT_REGEX = Regex(
        "\\.(mp4|mkv|webm|mov|m3u8|mpd|srt|vtt|zip|mobileconfig)(\\?|$)",
        RegexOption.IGNORE_CASE
    )

    const val POPUP_GUARD_JS: String = "(() => {\n  'use strict';\n\n  const EMBED_DOMAINS = [\"vidrift.net\",\"vidrift.in\",\"multiembed.mov\",\"streamingnow.mov\",\"apiplayer.ru\",\"2embed.cc\",\"2embed.skin\",\"2embed.top\",\"vidsrc.mov\",\"vidsrc.buzz\",\"vidsrc.to\",\"vidsrc.me\",\"vidsrc.xyz\",\"vidsrc.in\",\"vidsrc.pm\",\"vidsrc.net\",\"vidsrc.icu\",\"vidsrc.vip\",\"vidsrc.pro\",\"vidsrc.nl\",\"111movies.net\",\"111movies.com\",\"streamrip.fun\",\"cloudnestra.com\",\"shadowlandschronicles.com\",\"megacloud.tv\",\"megacloud.blog\",\"megacloud.club\",\"rapid-cloud.co\",\"vidplay.site\",\"filemoon.sx\",\"streamwish.to\",\"doodstream.com\",\"dood.wf\",\"mixdrop.co\",\"embedsu.com\",\"videasy.net\",\"vidlink.pro\",\"autoembed.cc\",\"autoembed.co\",\"smashystream.com\",\"smashy.stream\",\"rivestream.org\",\"vidbinge.com\",\"warezcdn.link\"];\n\n  const hostMatches = (hostname) => {\n    if (!hostname) return false;\n    const h = String(hostname).toLowerCase();\n    return EMBED_DOMAINS.some((d) => h === d || h.endsWith('.' + d));\n  };\n\n  const referrerMatches = () => {\n    try {\n      if (!document.referrer) return false;\n      return hostMatches(new URL(document.referrer).hostname);\n    } catch {\n      return false;\n    }\n  };\n\n  const ancestorMatches = () => {\n    try {\n      const list = location.ancestorOrigins;\n      if (!list || !list.length) return false;\n      for (let i = 0; i < list.length; i++) {\n        const origin = list[i];\n        try {\n          if (hostMatches(new URL(origin).hostname)) return true;\n        } catch {\n          // Ignore invalid origin\n        }\n      }\n    } catch {\n      // Ignore ancestor read errors\n    }\n    return false;\n  };\n\n  if (!false) {\n    const signalIfAppPage = () => {\n      try {\n        if (document.querySelector('meta[name=\"openmovies-app\"]')) {\n          document.documentElement.setAttribute('data-openmovies-blocker', '1.1.0');\n          window.dispatchEvent(new CustomEvent('openmovies-blocker-ready'));\n        }\n      } catch {\n        // Ignore DOM errors\n      }\n    };\n    if (document.readyState === 'loading') {\n      document.addEventListener('DOMContentLoaded', signalIfAppPage, { once: true });\n    } else {\n      signalIfAppPage();\n    }\n  }\n\n  if (!hostMatches(location.hostname) && !ancestorMatches() && !referrerMatches()) {\n    return;\n  }\n\n  const targetWin = window;\n  if (targetWin.__openMoviesPopupGuardInstalled) return;\n  try {\n    Object.defineProperty(targetWin, '__openMoviesPopupGuardInstalled', {\n      value: true,\n      configurable: false,\n    });\n  } catch {\n    targetWin.__openMoviesPopupGuardInstalled = true;\n  }\n\n  const isAllowedUrl = (raw) => {\n    if (!raw || typeof raw !== 'string') return false;\n    const trimmed = raw.trim();\n    if (!trimmed || trimmed === 'about:blank' || trimmed.startsWith('javascript:')) return false;\n    if (trimmed.startsWith('blob:')) return true;\n    try {\n      const parsed = new URL(trimmed, location.href);\n      if (/\\.(mp4|mkv|webm|mov|m3u8|mpd|srt|vtt|zip)(\\?|\$)/i.test(parsed.pathname)) {\n        return true;\n      }\n      if (parsed.hostname.endsWith('streamrip.fun')) return true;\n      if (parsed.searchParams.has('download') && parsed.hostname === location.hostname) {\n        return true;\n      }\n    } catch {\n      return false;\n    }\n    return false;\n  };\n\n  const noop = () => {};\n  const makeDecoyWindow = () => {\n    const decoyLoc = {\n      href: '',\n      assign: noop,\n      replace: noop,\n      reload: noop,\n      toString: () => '',\n    };\n    const decoyDoc = {\n      open: noop,\n      write: noop,\n      writeln: noop,\n      close: noop,\n      createElement: () => ({}),\n      body: {},\n      head: {},\n    };\n    return {\n      closed: false,\n      opener: null,\n      focus: noop,\n      blur: noop,\n      close: noop,\n      postMessage: noop,\n      location: decoyLoc,\n      document: decoyDoc,\n      moveTo: noop,\n      resizeTo: noop,\n      scrollTo: noop,\n    };\n  };\n\n  const originalOpen = targetWin.open;\n  const guardedOpen = function (url, target, features) {\n    if (typeof url === 'string' && isAllowedUrl(url)) {\n      return originalOpen.call(targetWin, url, target, features);\n    }\n    return makeDecoyWindow();\n  };\n\n  try {\n    Object.defineProperty(targetWin, 'open', {\n      get: () => guardedOpen,\n      set: noop,\n      configurable: true,\n    });\n  } catch {\n    try {\n      targetWin.open = guardedOpen;\n    } catch {\n      // Ignore locked window.open\n    }\n  }\n\n  try {\n    if (targetWin.Window && targetWin.Window.prototype) {\n      Object.defineProperty(targetWin.Window.prototype, 'open', {\n        value: guardedOpen,\n        writable: false,\n        configurable: true,\n      });\n    }\n  } catch {\n    // Ignore prototype lock\n  }\n\n  try {\n    const anchorProto = targetWin.HTMLAnchorElement && targetWin.HTMLAnchorElement.prototype;\n    if (anchorProto && anchorProto.click) {\n      const originalAnchorClick = anchorProto.click;\n      anchorProto.click = function () {\n        const href = this.getAttribute('href') || this.href || '';\n        const tgt = (this.target || '').toLowerCase();\n        const isDownload = this.hasAttribute('download') || isAllowedUrl(href);\n        if (!isDownload && (tgt === '_blank' || (tgt && tgt !== '_self'))) {\n          return;\n        }\n        return originalAnchorClick.apply(this, arguments);\n      };\n    }\n  } catch {\n    // Ignore anchor prototype errors\n  }\n\n  try {\n    const formProto = targetWin.HTMLFormElement && targetWin.HTMLFormElement.prototype;\n    if (formProto && formProto.submit) {\n      const originalFormSubmit = formProto.submit;\n      formProto.submit = function () {\n        const tgt = (this.target || '').toLowerCase();\n        const action = this.getAttribute('action') || this.action || '';\n        if (tgt === '_blank' && !isAllowedUrl(action)) {\n          return;\n        }\n        return originalFormSubmit.apply(this, arguments);\n      };\n    }\n  } catch {\n    // Ignore form prototype errors\n  }\n\n  const blockBlankLinkEvent = (e) => {\n    const el = e.target && e.target.closest ? e.target.closest('a') : null;\n    if (!el) return;\n    const href = el.getAttribute('href') || el.href || '';\n    const tgt = (el.target || '').toLowerCase();\n    if (el.hasAttribute('download') || isAllowedUrl(href)) return;\n    if (tgt === '_blank' || (tgt && tgt !== '_self')) {\n      e.preventDefault();\n      e.stopImmediatePropagation();\n      return;\n    }\n    try {\n      const linkHost = href ? new URL(href, location.href).hostname : '';\n      if (linkHost && linkHost !== location.hostname && !hostMatches(linkHost)) {\n        const style = targetWin.getComputedStyle ? targetWin.getComputedStyle(el) : null;\n        if (\n          style &&\n          (style.position === 'fixed' || style.position === 'absolute') &&\n          (parseInt(style.zIndex || '0', 10) > 10 || style.opacity === '0')\n        ) {\n          e.preventDefault();\n          e.stopImmediatePropagation();\n        }\n      }\n    } catch {\n      // Ignore URL parse error\n    }\n  };\n\n  targetWin.addEventListener('click', blockBlankLinkEvent, true);\n  targetWin.addEventListener('auxclick', blockBlankLinkEvent, true);\n})();\n"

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

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Laptop,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { GITHUB_RELEASES_URL, useApkStatus } from '../hooks/useApkStatus';

const ADGUARD_DOH_URL = 'https://dns.adguard-dns.com/dns-query';
const ADGUARD_DOT_HOST = 'dns.adguard-dns.com';

type DeviceTab = 'desktop' | 'ios' | 'android' | 'userscript';

interface BrowserBlockerPanelProps {
  variant?: 'home' | 'player';
  defaultExpanded?: boolean;
  onDismiss?: () => void;
  focusGuard?: boolean;
  onToggleFocusGuard?: () => void;
  blockedPopupsCount?: number;
}

function detectEnvironment(): {
  defaultTab: DeviceTab;
  browserLabel: string;
  extensionsUrl: string;
  securityUrl: string;
} {
  if (typeof navigator === 'undefined') {
    return {
      defaultTab: 'desktop',
      browserLabel: 'Chrome / Edge / Brave',
      extensionsUrl: 'chrome://extensions',
      securityUrl: 'chrome://settings/security',
    };
  }

  const ua = navigator.userAgent || '';
  const isIpad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIos = /iPhone|iPod/i.test(ua) || isIpad;
  const isAndroid = /Android/i.test(ua);
  const isSafariDesktop =
    /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Brave|Firefox/i.test(ua);
  const isEdge = /Edg\//i.test(ua);
  const isFirefox = /Firefox/i.test(ua);

  if (isIos) {
    return {
      defaultTab: 'ios',
      browserLabel: 'iPhone / iPad',
      extensionsUrl: 'chrome://extensions',
      securityUrl: 'chrome://settings/security',
    };
  }

  if (isAndroid) {
    return {
      defaultTab: 'android',
      browserLabel: 'Android',
      extensionsUrl: 'chrome://extensions',
      securityUrl: 'chrome://settings/security',
    };
  }

  if (isSafariDesktop) {
    return {
      defaultTab: 'ios',
      browserLabel: 'Mac Safari',
      extensionsUrl: 'chrome://extensions',
      securityUrl: 'chrome://settings/security',
    };
  }

  if (isFirefox) {
    return {
      defaultTab: 'userscript',
      browserLabel: 'Firefox',
      extensionsUrl: 'about:addons',
      securityUrl: 'about:preferences#privacy',
    };
  }

  if (isEdge) {
    return {
      defaultTab: 'desktop',
      browserLabel: 'Microsoft Edge',
      extensionsUrl: 'edge://extensions',
      securityUrl: 'edge://settings/privacy',
    };
  }

  return {
    defaultTab: 'desktop',
    browserLabel: 'Chrome / Brave',
    extensionsUrl: 'chrome://extensions',
    securityUrl: 'chrome://settings/security',
  };
}

export const BrowserBlockerPanel: React.FC<BrowserBlockerPanelProps> = ({
  variant = 'home',
  defaultExpanded = false,
  onDismiss,
  focusGuard,
  onToggleFocusGuard,
  blockedPopupsCount = 0,
}) => {
  const env = useMemo(() => detectEnvironment(), []);
  const [activeTab, setActiveTab] = useState<DeviceTab>(env.defaultTab);
  const [showAllOptions, setShowAllOptions] = useState<boolean>(
    defaultExpanded || variant === 'home'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showApkGuide, setShowApkGuide] = useState<boolean>(false);
  const apkStatus = useApkStatus();
  const [extensionActive, setExtensionActive] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return Boolean(document.documentElement.getAttribute('data-openmovies-blocker'));
  });

  useEffect(() => {
    const onReady = () => setExtensionActive(true);
    window.addEventListener('openmovies-blocker-ready', onReady);
    if (document.documentElement.getAttribute('data-openmovies-blocker')) {
      setExtensionActive(true);
    }
    return () => window.removeEventListener('openmovies-blocker-ready', onReady);
  }, []);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  if (extensionActive && variant === 'home') {
    return (
      <section
        aria-label="Browser popup blocker status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-4 py-3 text-xs"
      >
        <div className="flex items-center gap-2.5 text-[var(--om-text-secondary)]">
          <ShieldCheck className="w-4 h-4 text-[var(--om-text)] shrink-0" />
          <span>
            <strong className="font-semibold text-[var(--om-text)]">Open Movies Blocker Active</strong> — Popups &amp; ad trackers are blocked across all 7 servers without sandboxing.
          </span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {apkStatus.available && apkStatus.downloadUrl && (
            <a
              href={apkStatus.downloadUrl}
              download="OpenMovies.apk"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Android APK
            </a>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss status"
              className="text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Browser popup and ad blocker"
      className="rounded-lg border border-[var(--om-border)] dot-surface p-4 sm:p-5 space-y-4"
    >
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--om-accent)]/30 bg-[var(--om-accent)]/15 text-[var(--om-accent)]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--om-text)]">
                {extensionActive
                  ? 'Open Movies Blocker Active'
                  : '1-Minute Popup & Ad Blocker Setup'}
              </h2>
              <span className="text-[11px] font-medium text-[var(--om-text-muted)]">
                Detected: {env.browserLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--om-text-muted)] leading-relaxed">
              Stops popup tabs on Vidrift, VidSrc, 2Embed, and 111Movies without sandboxing.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleFocusGuard && (
            <button
              type="button"
              onClick={onToggleFocusGuard}
              className={`rounded-lg border px-3 py-2 min-h-[38px] text-xs font-medium transition-colors whitespace-nowrap ${
                focusGuard
                  ? 'border-white bg-[var(--om-inverted-bg)] text-[var(--om-inverted-text)] hover:bg-neutral-200'
                  : 'border-[var(--om-border)] bg-[var(--om-bg)] text-[var(--om-text-muted)] hover:text-[var(--om-text-secondary)]'
              }`}
            >
              {focusGuard ? 'Focus Guard On' : 'Focus Guard Off'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAllOptions((v) => !v)}
            aria-expanded={showAllOptions}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-2 min-h-[38px] text-xs font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap"
          >
            {showAllOptions ? 'Collapse' : 'Show Setup'}
            {showAllOptions ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Hide popup blocker setup"
              className="inline-flex items-center justify-center rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-2 min-h-[38px] min-w-[38px] text-[var(--om-text-muted)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showAllOptions && (
        <div className="space-y-4 border-t border-[var(--om-border)] pt-4">
          {/* Device Switcher Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'desktop', label: 'Chrome / Edge / Brave', icon: Laptop },
                { id: 'ios', label: 'iPhone / iPad / Mac', icon: Smartphone },
                { id: 'android', label: 'Android Phone', icon: Smartphone },
                { id: 'userscript', label: 'Tampermonkey / Firefox', icon: FileCode2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[var(--om-inverted-bg)] text-[var(--om-inverted-text)]'
                      : 'border border-[var(--om-border)] bg-[var(--om-bg)] text-[var(--om-text-muted)] hover:text-[var(--om-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  {tab.id === env.defaultTab && (
                    <span
                      className={`text-[10px] ${
                        isSelected ? 'text-[#525252]' : 'text-[var(--om-accent)]'
                      }`}
                    >
                      (Recommended)
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Desktop Chrome / Edge / Brave */}
          {activeTab === 'desktop' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 1
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Download &amp; Unzip</p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Download the blocker package and double-click (Mac) or right-click → Extract All (Windows).
                    </p>
                  </div>
                  <a
                    href="/api/blocker-extension.zip"
                    download="OpenMovies-Popup-Blocker.zip"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Extension (.zip)
                  </a>
                </div>

                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 2
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">
                      Open Extensions Page
                    </p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Browsers block direct links to internal pages—tap copy, open a new tab, paste, and press Enter.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('ext-url', env.extensionsUrl)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-3.5 py-2.5 min-h-[40px] text-xs font-medium text-[var(--om-text)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'ext-url' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--om-text)]" />
                        Copied {env.extensionsUrl} — Paste in New Tab
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy {env.extensionsUrl}
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 3
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">
                      Drag &amp; Drop the Folder
                    </p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Turn ON <strong className="text-[var(--om-text-secondary)]">Developer mode</strong> (top-right), then drag your unzipped folder anywhere onto that page and reload Open Movies.
                    </p>
                  </div>
                  <div className="rounded-md border border-[var(--om-border)] bg-[var(--om-surface)] px-3 py-2 text-[11px] text-[var(--om-text-muted)]">
                    Or use <strong className="text-[var(--om-text-secondary)]">Load unpacked</strong> and pick the unzipped folder.
                  </div>
                </div>
              </div>

              {/* Zero-download alternative */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-4 py-2.5 text-xs">
                <span className="text-[var(--om-text-muted)]">
                  <strong className="text-[var(--om-text-secondary)]">Don&apos;t want an extension?</strong> Turn on AdGuard Secure DNS in{' '}
                  <span className="font-mono text-[var(--om-text-secondary)]">{env.securityUrl}</span>:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyValue('sec-url', env.securityUrl)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-text)] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'sec-url' ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--om-text)]" />
                        Copied Settings URL
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy Settings URL
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyValue('doh', ADGUARD_DOH_URL)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-text)] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'doh' ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--om-text)]" />
                        Copied DNS URL
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy DNS URL
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: iPhone / iPad / Mac */}
          {activeTab === 'ios' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 1
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Download Apple Profile</p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Tap below and choose <strong className="text-[var(--om-text-secondary)]">Allow</strong> when Safari asks to download the configuration profile.
                  </p>
                </div>
                <a
                  href="/api/dns-profile.mobileconfig"
                  download="OpenMovies-AdGuard-DNS.mobileconfig"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  1-Tap Download Blocker Profile
                </a>
              </div>

              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 2
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Open Device Settings</p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Open the <strong className="text-[var(--om-text-secondary)]">Settings</strong> app → tap{' '}
                    <strong className="text-[var(--om-text-secondary)]">Profile Downloaded</strong> at the top (or General → VPN &amp; Device Management).
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 3
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Tap Install</p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Blocks ad &amp; popup networks system-wide across Safari &amp; Chrome with zero extensions. You can remove it anytime in Settings.
                  </p>
                </div>
                <a
                  href="/api/blocker.user.js"
                  download="openmovies-blocker.user.js"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--om-text-secondary)] hover:text-[var(--om-text)] transition-colors"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  Optional: Download Safari Userscript (.user.js)
                </a>
              </div>
            </div>
          )}

          {/* Tab 3: Android */}
          {activeTab === 'android' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 1
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Copy Private DNS Host</p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Fastest setup—Android blocks popup ad networks natively via Private DNS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('dot', ADGUARD_DOT_HOST)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'dot' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied: {ADGUARD_DOT_HOST}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy {ADGUARD_DOT_HOST}
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 2
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Open Android Settings</p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Go to <strong className="text-[var(--om-text-secondary)]">Settings</strong> →{' '}
                      <strong className="text-[var(--om-text-secondary)]">Network &amp; Internet</strong> (or Connections → More connection settings) →{' '}
                      <strong className="text-[var(--om-text-secondary)]">Private DNS</strong>.
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                      STEP 3
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Paste &amp; Save</p>
                    <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                      Pick <strong className="text-[var(--om-text-secondary)]">Private DNS provider hostname</strong>, paste{' '}
                      <span className="font-mono text-[var(--om-text-secondary)]">{ADGUARD_DOT_HOST}</span>, and tap Save.
                    </p>
                  </div>
                  <a
                    href="/api/blocker.user.js"
                    download="openmovies-blocker.user.js"
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--om-text-secondary)] hover:text-[var(--om-text)] transition-colors"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    Using Firefox / Kiwi? Get Userscript (.user.js)
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Tampermonkey / Violentmonkey / Firefox */}
          {activeTab === 'userscript' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 1
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">
                    Get a Script Manager
                  </p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Install the free <strong className="text-[var(--om-text-secondary)]">Violentmonkey</strong> or{' '}
                    <strong className="text-[var(--om-text-secondary)]">Tampermonkey</strong> add-on (no Developer mode needed).
                  </p>
                </div>
                <a
                  href="https://violentmonkey.github.io/get-it/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-3.5 py-2.5 min-h-[40px] text-xs font-medium text-[var(--om-text)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap"
                >
                  Get Violentmonkey (1-Click Store)
                </a>
              </div>

              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 2
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">1-Click Script Install</p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Once installed, click below—your script manager opens a tab with an <strong className="text-[var(--om-text-secondary)]">Install</strong> button automatically.
                  </p>
                </div>
                <a
                  href="/api/blocker.user.js"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2.5 min-h-[40px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  Install Open Movies Userscript
                </a>
              </div>

              <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] p-4 flex flex-col justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                    STEP 3
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--om-text)]">Watch Ad-Free</p>
                  <p className="mt-1 text-[var(--om-text-muted)] leading-relaxed">
                    Refresh any movie, TV show, or anime page—popups are blocked inside all 7 servers with zero sandbox warnings.
                  </p>
                </div>
                {blockedPopupsCount > 0 && (
                  <p className="text-[11px] text-[var(--om-text-dim)]">
                    Parent popup attempts blocked: {blockedPopupsCount}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Always-visible Android APK Download Strip */}
          <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-4 py-3 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 max-w-2xl">
                <p className="font-semibold text-[var(--om-text)] flex flex-wrap items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--om-accent)] shrink-0" />
                  Android App (.apk) — Built-In Ad &amp; Popup Blocker
                  {apkStatus.version && (
                    <span className="font-mono text-[11px] font-normal text-[var(--om-text-muted)]">
                      {apkStatus.version}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[var(--om-text-muted)] leading-relaxed">
                  {apkStatus.available
                    ? 'Always pulls the latest release from GitHub. Standalone native Kotlin app with on-device catalog, caching, downloads, and ad/popup blocking across all 7 servers.'
                    : 'No published APK release was found yet on GitHub Releases. Run Build Android APK on GitHub to publish it automatically, or download the Kotlin project.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {apkStatus.available && apkStatus.downloadUrl ? (
                  <a
                    href={apkStatus.downloadUrl}
                    download="OpenMovies.apk"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download OpenMovies.apk
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowApkGuide((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {showApkGuide ? 'Hide APK Steps' : 'Get OpenMovies.apk'}
                  </button>
                )}
                <a
                  href={apkStatus.releaseUrl || GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-3.5 py-2 min-h-[38px] text-xs font-medium text-[var(--om-text)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  All Releases
                </a>
                <a
                  href="/api/android-kotlin.zip"
                  download="OpenMovies-Android-Kotlin.zip"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-surface)] px-3.5 py-2 min-h-[38px] text-xs font-medium text-[var(--om-text)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Kotlin Project (.zip)
                </a>
              </div>
            </div>

            {showApkGuide && !apkStatus.available && (
              <div className="border-t border-[var(--om-border)] pt-2.5 text-[11px] text-[var(--om-text-muted)] space-y-1 leading-relaxed">
                <p>
                  <strong className="text-[var(--om-text-secondary)]">1. Publish the latest release:</strong>{' '}
                  Sync your repo to GitHub and run <strong className="text-[var(--om-text-secondary)]">Actions → Build Android APK → Run workflow</strong>. Once published, this button automatically downloads the newest APK from{' '}
                  <a
                    href={GITHUB_RELEASES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--om-text-secondary)] underline hover:text-[var(--om-text)]"
                  >
                    GitHub Releases
                  </a>
                  .
                </p>
                <p>
                  <strong className="text-[var(--om-text-secondary)]">2. Or compile locally:</strong> Click{' '}
                  <strong className="text-[var(--om-text-secondary)]">Kotlin Project (.zip)</strong> above, extract it, open in Android Studio, and use{' '}
                  <strong className="text-[var(--om-text-secondary)]">Build → Build APK(s)</strong>.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

import { useEffect, useState } from 'react';

export const GITHUB_RELEASES_URL = 'https://github.com/Prathamapra/openmovies/releases/';
export const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/Prathamapra/openmovies/releases/latest';
export const GITHUB_LATEST_APK_URL =
  'https://github.com/Prathamapra/openmovies/releases/latest/download/OpenMovies.apk';

export interface ApkStatus {
  available: boolean;
  downloadUrl: string | null;
  releaseUrl: string;
  version: string | null;
  builtAt: string | null;
  source: 'vite-env' | 'github-release' | 'cloudflare-asset' | 'env' | 'manifest' | 'none';
}

function getInitialApkStatus(): ApkStatus {
  const envUrl = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();
  if (envUrl) {
    return {
      available: true,
      downloadUrl: envUrl,
      releaseUrl: GITHUB_RELEASES_URL,
      version: null,
      builtAt: null,
      source: 'vite-env',
    };
  }
  return {
    available: true,
    downloadUrl: GITHUB_LATEST_APK_URL,
    releaseUrl: GITHUB_RELEASES_URL,
    version: null,
    builtAt: null,
    source: 'github-release',
  };
}

export function useApkStatus(): ApkStatus {
  const [status, setStatus] = useState<ApkStatus>(getInitialApkStatus);

  useEffect(() => {
    if (status.source === 'vite-env') return;
    const controller = new AbortController();

    async function checkApk() {
      try {
        const res = await fetch('/api/apk-status', { signal: controller.signal });
        if (res.ok) {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('application/json')) {
            const data = (await res.json()) as Partial<ApkStatus>;
            setStatus({
              available: Boolean(data.available && data.downloadUrl),
              downloadUrl: data.available && data.downloadUrl ? data.downloadUrl : null,
              releaseUrl: data.releaseUrl || GITHUB_RELEASES_URL,
              version: data.version || null,
              builtAt: data.builtAt || null,
              source: data.source || 'github-release',
            });
            return;
          }
        }
      } catch {
        // Ignore abort / network errors and fall back to GitHub API directly
      }

      try {
        const ghRes = await fetch(GITHUB_LATEST_RELEASE_API, {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (ghRes.ok) {
          const data = (await ghRes.json()) as {
            tag_name?: string;
            name?: string;
            published_at?: string;
            html_url?: string;
            assets?: Array<{ name?: string; browser_download_url?: string }>;
          };
          const assets = Array.isArray(data.assets) ? data.assets : [];
          const apkAsset =
            assets.find((a) => (a.name || '').toLowerCase() === 'openmovies.apk') ||
            assets.find((a) => (a.name || '').toLowerCase().endsWith('.apk'));

          if (apkAsset?.browser_download_url) {
            setStatus({
              available: true,
              downloadUrl: apkAsset.browser_download_url,
              releaseUrl: data.html_url || GITHUB_RELEASES_URL,
              version: (data.tag_name || data.name || '').trim() || null,
              builtAt: data.published_at || null,
              source: 'github-release',
            });
            return;
          }

          setStatus({
            available: false,
            downloadUrl: null,
            releaseUrl: data.html_url || GITHUB_RELEASES_URL,
            version: (data.tag_name || data.name || '').trim() || null,
            builtAt: data.published_at || null,
            source: 'none',
          });
          return;
        }
        if (ghRes.status === 404) {
          setStatus({
            available: false,
            downloadUrl: null,
            releaseUrl: GITHUB_RELEASES_URL,
            version: null,
            builtAt: null,
            source: 'none',
          });
        }
      } catch {
        // Keep default GITHUB_LATEST_APK_URL fallback
      }
    }

    void checkApk();
    return () => controller.abort();
  }, [status.source]);

  return status;
}

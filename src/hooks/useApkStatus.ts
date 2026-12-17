import { useEffect, useState } from 'react';

export interface ApkStatus {
  available: boolean;
  downloadUrl: string | null;
  version: string | null;
  builtAt: string | null;
  source: 'vite-env' | 'cloudflare-asset' | 'env' | 'manifest' | 'none';
}

function getInitialApkStatus(): ApkStatus {
  const envUrl = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();
  if (envUrl) {
    return {
      available: true,
      downloadUrl: envUrl,
      version: null,
      builtAt: null,
      source: 'vite-env',
    };
  }
  return {
    available: false,
    downloadUrl: null,
    version: null,
    builtAt: null,
    source: 'none',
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
            if (data.available && data.downloadUrl) {
              setStatus({
                available: true,
                downloadUrl: data.downloadUrl,
                version: data.version || null,
                builtAt: data.builtAt || null,
                source: data.source || 'cloudflare-asset',
              });
              return;
            }
          }
        }
      } catch {
        // Ignore abort / network errors
      }

      // Static fallback check for Vite dev / static hosts
      try {
        const manifestRes = await fetch('/apk-manifest.json', { signal: controller.signal });
        const ct = (manifestRes.headers.get('content-type') || '').toLowerCase();
        if (manifestRes.ok && ct.includes('application/json')) {
          const manifest = (await manifestRes.json()) as {
            apkUrl?: string;
            directPath?: string;
            version?: string;
            builtAt?: string;
          };
          const url = manifest.directPath || manifest.apkUrl;
          if (url) {
            setStatus({
              available: true,
              downloadUrl: url,
              version: manifest.version || null,
              builtAt: manifest.builtAt || null,
              source: 'manifest',
            });
          }
        }
      } catch {
        // Ignore
      }
    }

    void checkApk();
    return () => controller.abort();
  }, [status.source]);

  return status;
}

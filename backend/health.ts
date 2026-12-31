export interface ServerHealthTarget {
  key: string;
  label: string;
  url: string;
}

export interface ServerHealthResult {
  key: string;
  label: string;
  url: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  error?: string;
}

export interface ServerHealthSnapshot {
  checkedAt: number;
  ttlMs: number;
  cached: boolean;
  servers: Record<string, ServerHealthResult>;
}

export const SERVER_HEALTH_TTL_MS = 3 * 60 * 1000;
const PROBE_TIMEOUT_MS = 3500;

export const SERVER_HEALTH_TARGETS: ServerHealthTarget[] = [
  { key: 'vidrift', label: 'Vidrift', url: 'https://embed.vidrift.net/' },
  { key: 'apiplayer', label: 'ApiPlayer', url: 'https://apiplayer.ru/' },
  { key: '111movies', label: '111Movies', url: 'https://111movies.net/' },
  { key: 'hdplay4u', label: 'HDPlay4u', url: 'https://hdplay4u.tv/' },
  { key: 'vidsrc-mov', label: 'VidSrc.mov', url: 'https://vidsrc.mov/' },
  { key: 'vidsrc-buzz', label: 'VidSrc.buzz', url: 'https://vidsrc.buzz/' },
  { key: '2embed', label: '2Embed', url: 'https://vidcore.io/' },
  { key: '2embed2', label: '2Embed2', url: 'https://www.2embed.cc/' },
  { key: 'multiembed', label: 'MultiEmbed', url: 'https://multiembed.mov/' },
  { key: 'zokoanime', label: 'ZokoAnime', url: 'https://zokoanime.video/' },
];

let cachedSnapshot: ServerHealthSnapshot | null = null;
let inFlightProbe: Promise<ServerHealthSnapshot> | null = null;

async function fetchWithTimeout(
  url: string,
  method: 'HEAD' | 'GET',
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; OpenMoviesHealthProbe/1.0; +https://openmovies.thamapra.workers.dev)',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function probeTarget(target: ServerHealthTarget): Promise<ServerHealthResult> {
  const start = Date.now();
  try {
    let res = await fetchWithTimeout(target.url, 'HEAD', PROBE_TIMEOUT_MS);
    if (res.status === 405 || res.status === 501) {
      res = await fetchWithTimeout(target.url, 'GET', PROBE_TIMEOUT_MS);
    }
    try {
      await res.body?.cancel();
    } catch {
      // Ignore cancel errors on already-closed bodies
    }
    const latencyMs = Math.max(0, Date.now() - start);
    // Treat HTTP < 500 (including 3xx, 401, 403 bot walls, or 404 root pages) as reachable
    const ok = res.status > 0 && res.status < 500;
    return {
      key: target.key,
      label: target.label,
      url: target.url,
      ok,
      status: res.status,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Math.max(0, Date.now() - start);
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      key: target.key,
      label: target.label,
      url: target.url,
      ok: false,
      status: 0,
      latencyMs,
      error: message.slice(0, 120),
    };
  }
}

export async function getServerHealthSnapshot(forceRefresh = false): Promise<ServerHealthSnapshot> {
  const now = Date.now();
  if (!forceRefresh && cachedSnapshot && now - cachedSnapshot.checkedAt < SERVER_HEALTH_TTL_MS) {
    return {
      ...cachedSnapshot,
      cached: true,
    };
  }

  if (!forceRefresh && inFlightProbe) {
    return inFlightProbe;
  }

  const probePromise = (async () => {
    const settled = await Promise.allSettled(SERVER_HEALTH_TARGETS.map((t) => probeTarget(t)));
    const servers: Record<string, ServerHealthResult> = {};

    settled.forEach((entry, idx) => {
      const target = SERVER_HEALTH_TARGETS[idx];
      if (entry.status === 'fulfilled') {
        servers[target.key] = entry.value;
      } else {
        servers[target.key] = {
          key: target.key,
          label: target.label,
          url: target.url,
          ok: false,
          status: 0,
          latencyMs: PROBE_TIMEOUT_MS,
          error: 'Probe failed',
        };
      }
    });

    const snapshot: ServerHealthSnapshot = {
      checkedAt: Date.now(),
      ttlMs: SERVER_HEALTH_TTL_MS,
      cached: false,
      servers,
    };
    cachedSnapshot = snapshot;
    return snapshot;
  })();

  inFlightProbe = probePromise;
  try {
    return await probePromise;
  } finally {
    if (inFlightProbe === probePromise) {
      inFlightProbe = null;
    }
  }
}

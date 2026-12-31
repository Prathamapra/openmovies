import { Movie } from '../types/movie';
import { fetchAnimeMappingClient } from './anilistClient';

const STORAGE_HEALTH_KEY = 'openmovies_server_health_v1';
const STORAGE_AUTO_FALLBACK_KEY = 'openmovies_auto_fallback_v1';
const FAILURE_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const EDGE_HEALTH_CACHE_MS = 3 * 60 * 1000; // 3 minutes

export interface LocalServerStat {
  lastOk?: number;
  lastFail?: number;
  failCount?: number;
}

export interface EdgeServerHealthEntry {
  key: string;
  ok: boolean;
  status: number;
  latencyMs: number;
}

export type EdgeServerHealthMap = Record<string, EdgeServerHealthEntry>;

let edgeHealthCache: { fetchedAt: number; servers: EdgeServerHealthMap } | null = null;
let edgeHealthInFlight: Promise<EdgeServerHealthMap> | null = null;

const metadataPrefetchCache = new Map<string, Partial<Movie>>();
const metadataPrefetchInFlight = new Map<string, Promise<Partial<Movie> | null>>();

export function mapSourceIdToHealthKey(sourceId: string): string {
  const id = (sourceId || '').toLowerCase();
  if (id.startsWith('vidrift')) return 'vidrift';
  if (id.startsWith('apiplayer')) return 'apiplayer';
  if (id.startsWith('111movies')) return '111movies';
  if (id.startsWith('hdplay4u')) return 'hdplay4u';
  if (id.startsWith('vidsrc-mov')) return 'vidsrc-mov';
  if (id.startsWith('vidsrc-buzz')) return 'vidsrc-buzz';
  if (id.startsWith('2embed2')) return '2embed2';
  if (id.startsWith('2embed')) return '2embed';
  if (id.startsWith('multiembed')) return 'multiembed';
  if (id.startsWith('zokoanime')) return 'zokoanime';
  return id;
}

function readHealthMap(): Record<string, LocalServerStat> {
  try {
    const raw = localStorage.getItem(STORAGE_HEALTH_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalServerStat>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeHealthMap(map: Record<string, LocalServerStat>): void {
  try {
    localStorage.setItem(STORAGE_HEALTH_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordServerSuccess(sourceId: string): void {
  const key = mapSourceIdToHealthKey(sourceId);
  if (!key) return;
  const map = readHealthMap();
  map[key] = { lastOk: Date.now(), failCount: 0 };
  writeHealthMap(map);
}

export function recordServerFailure(sourceId: string): void {
  const key = mapSourceIdToHealthKey(sourceId);
  if (!key) return;
  const map = readHealthMap();
  const prev = map[key];
  map[key] = {
    lastOk: prev?.lastOk,
    lastFail: Date.now(),
    failCount: Math.min(10, (prev?.failCount || 0) + 1),
  };
  writeHealthMap(map);
}

export function isServerCoolingDown(
  sourceId: string,
  now = Date.now(),
  edgeMap?: EdgeServerHealthMap | null
): boolean {
  const key = mapSourceIdToHealthKey(sourceId);
  if (!key) return false;
  if (edgeMap && edgeMap[key] && edgeMap[key].ok === false) {
    return true;
  }
  const stat = readHealthMap()[key];
  if (!stat?.lastFail) return false;
  if (stat.lastOk && stat.lastOk >= stat.lastFail) return false;
  return now - stat.lastFail < FAILURE_COOLDOWN_MS;
}

export function readAutoFallback(): boolean {
  try {
    return localStorage.getItem(STORAGE_AUTO_FALLBACK_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function writeAutoFallback(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_AUTO_FALLBACK_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Picks the first healthy source in canonical 1–9 order (or 1–2 for anime).
 * Falls back to the first source after `afterSourceId` (or canonical index 0)
 * if all servers appear to be cooling down.
 */
export function pickBestHealthySource<T extends { id: string }>(
  sources: T[],
  edgeMap?: EdgeServerHealthMap | null,
  options?: { afterSourceId?: string; skipIds?: Set<string> }
): T | null {
  if (!sources.length) return null;
  const now = Date.now();
  const skip = options?.skipIds;
  const startIdx = options?.afterSourceId
    ? Math.max(0, sources.findIndex((s) => s.id === options.afterSourceId))
    : -1;

  const ordered =
    startIdx >= 0
      ? [...sources.slice(startIdx + 1), ...sources.slice(0, startIdx)]
      : sources;

  const healthy = ordered.find(
    (s) => (!skip || !skip.has(s.id)) && !isServerCoolingDown(s.id, now, edgeMap)
  );
  if (healthy) return healthy;

  // If every remaining server is cooling down, still advance to the next server cleanly
  const unskipped = ordered.find((s) => !skip || !skip.has(s.id));
  return unskipped || ordered[0] || sources[0];
}

export async function fetchEdgeServerHealth(force = false): Promise<EdgeServerHealthMap> {
  const now = Date.now();
  if (!force && edgeHealthCache && now - edgeHealthCache.fetchedAt < EDGE_HEALTH_CACHE_MS) {
    return edgeHealthCache.servers;
  }
  if (!force && edgeHealthInFlight) {
    return edgeHealthInFlight;
  }

  const req = (async () => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch('/api/servers/health', { signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) return edgeHealthCache?.servers || {};
      const data = (await res.json()) as { servers?: EdgeServerHealthMap };
      const servers = data?.servers && typeof data.servers === 'object' ? data.servers : {};
      edgeHealthCache = { fetchedAt: Date.now(), servers };
      return servers;
    } catch {
      return edgeHealthCache?.servers || {};
    }
  })();

  edgeHealthInFlight = req;
  try {
    return await req;
  } finally {
    if (edgeHealthInFlight === req) {
      edgeHealthInFlight = null;
    }
  }
}

export function getPrefetchedMetadata(movie: Movie): Partial<Movie> | null {
  const key = movie.mediaType === 'anime'
    ? `al:${movie.anilistId || movie.imdbId.replace(/^al-/i, '')}`
    : `tt:${movie.imdbId.toLowerCase()}`;
  return metadataPrefetchCache.get(key) || null;
}

export function prefetchTitleMetadata(movie: Movie): void {
  if (!movie) return;

  if (movie.mediaType === 'anime') {
    const alId = (movie.anilistId || movie.imdbId.replace(/^al-/i, '')).trim();
    if (!/^\d+$/.test(alId) || movie.malId) return;
    const key = `al:${alId}`;
    if (metadataPrefetchCache.has(key) || metadataPrefetchInFlight.has(key)) return;

    const promise = fetchAnimeMappingClient(alId)
      .then((mapping) => {
        if (!mapping?.malId && !mapping?.tmdbId) return null;
        const partial: Partial<Movie> = {
          malId: mapping.malId || undefined,
          tmdbId: mapping.tmdbId || undefined,
        };
        metadataPrefetchCache.set(key, partial);
        return partial;
      })
      .catch(() => null)
      .finally(() => {
        metadataPrefetchInFlight.delete(key);
      });
    metadataPrefetchInFlight.set(key, promise);
    return;
  }

  if (movie.tmdbId || !/^tt\d+$/i.test(movie.imdbId)) return;
  const cleanId = movie.imdbId.toLowerCase();
  const key = `tt:${cleanId}`;
  if (metadataPrefetchCache.has(key) || metadataPrefetchInFlight.has(key)) return;

  const typeQuery = movie.mediaType ? `?type=${movie.mediaType}` : '';
  const promise = fetch(`/api/imdb/${encodeURIComponent(cleanId)}${typeQuery}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { movie?: Partial<Movie> | null } | null) => {
      if (!data?.movie) return null;
      metadataPrefetchCache.set(key, data.movie);
      return data.movie;
    })
    .catch(() => null)
    .finally(() => {
      metadataPrefetchInFlight.delete(key);
    });
  metadataPrefetchInFlight.set(key, promise);
}

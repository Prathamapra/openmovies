import { Movie } from '../types/movie';

const STORAGE_KEY = 'openmovies_watch_progress_v1';

export interface WatchProgressEntry {
  key: string;
  mediaType: 'movie' | 'tv' | 'anime';
  season?: number;
  episode?: number;
  dub?: boolean;
  serverId?: string;
  positionSec: number;
  durationSec?: number;
  updatedAt: number;
}

export function getWatchProgressKey(
  movie: Pick<Movie, 'imdbId' | 'anilistId' | 'mediaType'>
): string {
  if (movie.mediaType === 'anime') {
    const al = (movie.anilistId || movie.imdbId.replace(/^al-/i, '')).trim();
    if (/^\d+$/.test(al)) return `al-${al}`;
  }
  return movie.imdbId.trim().toLowerCase();
}

export function readAllWatchProgress(): Record<string, WatchProgressEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, WatchProgressEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllWatchProgress(map: Record<string, WatchProgressEntry>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function readWatchProgress(
  movie: Pick<Movie, 'imdbId' | 'anilistId' | 'mediaType'>
): WatchProgressEntry | null {
  const key = getWatchProgressKey(movie);
  if (!key) return null;
  const entry = readAllWatchProgress()[key];
  return entry && typeof entry === 'object' ? entry : null;
}

export function saveWatchProgress(
  movie: Pick<Movie, 'imdbId' | 'anilistId' | 'mediaType'>,
  patch: Partial<Omit<WatchProgressEntry, 'key' | 'mediaType'>>
): WatchProgressEntry {
  const key = getWatchProgressKey(movie);
  const mediaType = movie.mediaType || 'movie';
  const map = readAllWatchProgress();
  const prev = map[key];

  const episodeChanged =
    patch.episode !== undefined &&
    prev &&
    (prev.episode !== patch.episode || (patch.season !== undefined && prev.season !== patch.season));

  const next: WatchProgressEntry = {
    key,
    mediaType,
    season: patch.season ?? prev?.season ?? (mediaType === 'tv' ? 1 : undefined),
    episode:
      patch.episode ?? prev?.episode ?? (mediaType === 'tv' || mediaType === 'anime' ? 1 : undefined),
    dub: patch.dub ?? prev?.dub,
    serverId: patch.serverId ?? prev?.serverId,
    positionSec:
      patch.positionSec !== undefined
        ? Math.max(0, Math.floor(patch.positionSec))
        : episodeChanged
          ? 0
          : prev?.positionSec || 0,
    durationSec:
      patch.durationSec !== undefined
        ? Math.max(0, Math.floor(patch.durationSec))
        : episodeChanged
          ? undefined
          : prev?.durationSec,
    updatedAt: patch.updatedAt ?? Date.now(),
  };

  map[key] = next;

  // Keep storage bounded to the 60 most recently watched titles
  const entries = Object.values(map);
  if (entries.length > 60) {
    entries
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(60)
      .forEach((old) => {
        delete map[old.key];
      });
  }

  writeAllWatchProgress(map);
  return next;
}

export function clearWatchProgress(
  movie?: Pick<Movie, 'imdbId' | 'anilistId' | 'mediaType'>
): void {
  if (!movie) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return;
  }
  const key = getWatchProgressKey(movie);
  const map = readAllWatchProgress();
  if (map[key]) {
    delete map[key];
    writeAllWatchProgress(map);
  }
}

export function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseTimestampInput(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    // Plain number treated as minutes (e.g. "42" -> 42:00)
    const mins = Number(trimmed);
    return Number.isFinite(mins) && mins >= 0 ? mins * 60 : null;
  }
  const parts = trimmed.split(':').map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) {
    return null;
  }
  const nums = parts.map(Number);
  if (nums.length === 2) {
    return nums[0] * 60 + Math.min(59, nums[1]);
  }
  return nums[0] * 3600 + Math.min(59, nums[1]) * 60 + Math.min(59, nums[2]);
}

export function formatRelativeTime(timestampMs: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  try {
    return new Date(timestampMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return `${diffDay}d ago`;
  }
}

export function formatProgressBadge(entry: WatchProgressEntry | null | undefined): string | null {
  if (!entry) return null;
  const timePart = entry.positionSec > 5 ? formatTimestamp(entry.positionSec) : null;
  if (entry.mediaType === 'tv') {
    const epPart = `S${entry.season || 1} E${entry.episode || 1}`;
    return timePart ? `${epPart} · ${timePart}` : epPart;
  }
  if (entry.mediaType === 'anime') {
    const epPart = `Ep ${entry.episode || 1}`;
    return timePart ? `${epPart} · ${timePart}` : epPart;
  }
  return timePart ? `At ${timePart}` : null;
}

export function getProgressPercent(entry: WatchProgressEntry | null | undefined): number {
  if (!entry || !entry.positionSec || entry.positionSec <= 5) return 0;
  if (entry.durationSec && entry.durationSec > 0) {
    return Math.min(100, Math.max(4, Math.round((entry.positionSec / entry.durationSec) * 100)));
  }
  return 0;
}

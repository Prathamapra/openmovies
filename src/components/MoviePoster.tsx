import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Play } from 'lucide-react';
import { Movie } from '../types/movie';
import { prefetchTitleMetadata } from '../utils/serverHealth';
import {
  WatchProgressEntry,
  formatProgressBadge,
  formatRelativeTime,
  getProgressPercent,
} from '../utils/watchProgress';

interface MoviePosterProps {
  movie: Movie;
  onPlay: (movie: Movie) => void;
  isSaved: boolean;
  onToggleSave: (movie: Movie) => void;
  progress?: WatchProgressEntry | null;
}

const DEFAULT_PALETTE = {
  from: '#121212',
  to: '#000000',
  accent: '#D71921',
};

function getGenreMotif(genres: string[], accent: string) {
  const primary = (genres[0] || '').toLowerCase();
  if (primary.includes('sci-fi')) {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 opacity-25" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="42" stroke={accent} strokeWidth="1" />
        <ellipse cx="60" cy="60" rx="54" ry="18" transform="rotate(-22 60 60)" stroke="white" strokeWidth="0.75" />
        <circle cx="88" cy="34" r="3" fill={accent} />
      </svg>
    );
  }
  if (primary.includes('thriller') || primary.includes('mystery') || primary.includes('crime')) {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 opacity-25" fill="none" aria-hidden="true">
        <rect x="24" y="24" width="72" height="72" stroke="white" strokeWidth="0.75" />
        <rect x="38" y="38" width="44" height="44" transform="rotate(45 60 60)" stroke={accent} strokeWidth="1" />
        <line x1="12" y1="60" x2="108" y2="60" stroke="white" strokeWidth="0.5" strokeDasharray="3 3" />
      </svg>
    );
  }
  if (primary.includes('animation')) {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 opacity-25" fill="none" aria-hidden="true">
        <circle cx="48" cy="54" r="26" stroke={accent} strokeWidth="1" />
        <circle cx="74" cy="68" r="22" stroke="white" strokeWidth="0.75" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 opacity-25" fill="none" aria-hidden="true">
      <line x1="20" y1="30" x2="100" y2="30" stroke="white" strokeWidth="0.75" />
      <circle cx="60" cy="60" r="28" stroke={accent} strokeWidth="1" />
      <line x1="20" y1="90" x2="100" y2="90" stroke="white" strokeWidth="0.75" />
    </svg>
  );
}

export const MoviePoster: React.FC<MoviePosterProps> = ({
  movie,
  onPlay,
  isSaved,
  onToggleSave,
  progress,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const prefetchTimerRef = useRef<number | null>(null);
  const progressBadge = formatProgressBadge(progress);
  const progressPct = getProgressPercent(progress);
  const lastSeenLabel = progress?.updatedAt ? formatRelativeTime(progress.updatedAt) : null;
  const palette = movie.palette || DEFAULT_PALETTE;
  const showImage = Boolean(movie.posterUrl && !imgFailed);

  const schedulePrefetch = () => {
    if (prefetchTimerRef.current !== null) return;
    prefetchTimerRef.current = window.setTimeout(() => {
      prefetchTimerRef.current = null;
      prefetchTitleMetadata(movie);
    }, 140);
  };

  const cancelPrefetch = () => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  useEffect(() => cancelPrefetch, []);

  const metaParts: string[] = [];
  if (movie.year) metaParts.push(String(movie.year));
  if (movie.mediaType === 'anime') {
    metaParts.push('Anime');
  } else if (movie.mediaType === 'tv') {
    metaParts.push('TV Series');
  } else if (movie.genres.length > 0) {
    metaParts.push(movie.genres[0]);
  }
  if (movie.rating) metaParts.push(`${movie.rating.toFixed(1)} ${movie.mediaType === 'anime' ? 'Score' : 'IMDb'}`);
  else if (movie.anilistId) metaParts.push(`AL ${movie.anilistId}`);
  else metaParts.push(movie.imdbId);

  return (
    <article
      className="group flex flex-col"
      onMouseEnter={schedulePrefetch}
      onMouseLeave={cancelPrefetch}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] transition-colors duration-200 group-hover:border-[var(--om-border-strong)]">
        <button
          type="button"
          onClick={() => onPlay(movie)}
          onFocus={schedulePrefetch}
          aria-label={`Watch ${movie.title}`}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--om-bg)]"
        >
          {showImage ? (
            <img
              src={movie.posterUrl}
              alt={`${movie.title} poster`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col justify-between p-4 dot-surface transition-transform duration-300 ease-out group-hover:scale-[1.03]">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--om-text-muted)] tabular-nums">
                <span>{movie.year || 'Film'}</span>
                <span>{movie.imdbId}</span>
              </div>

              <div className="flex items-center justify-center my-auto">
                {getGenreMotif(movie.genres, palette.accent || '#D71921')}
              </div>

              <div className="space-y-1 border-t border-dashed border-[var(--om-border)] pt-3">
                <p className="font-sans text-base font-semibold leading-tight tracking-tight text-[var(--om-text)] line-clamp-2">
                  {movie.title}
                </p>
                {movie.director && (
                  <p className="text-xs text-[var(--om-text-muted)] truncate">{movie.director}</p>
                )}
              </div>
            </div>
          )}

          {/* Hover Scrim & Play Affordance */}
          <div className="pointer-events-none absolute inset-0 bg-black/65 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center justify-center">
            <span className="inline-flex items-center gap-2 rounded-md bg-[var(--om-accent)] px-4 py-2 font-mono text-xs font-bold text-white">
              <Play className="w-3.5 h-3.5 fill-current" />
              {progressBadge ? 'Resume' : 'Watch'}
            </span>
          </div>

          {/* Saved Progress Badge & Bar */}
          {progressBadge && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pt-5 pb-1.5">
              <span className="inline-block font-mono text-[10px] font-bold text-white tabular-nums truncate max-w-full">
                {progressBadge}
              </span>
              {progressPct > 0 && (
                <div className="mt-1 h-1 w-full rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-[var(--om-accent)]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </button>

        {/* Watchlist Bookmark Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(movie);
          }}
          aria-label={isSaved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
          className={`absolute top-2 right-2 inline-flex items-center justify-center w-11 h-11 md:w-9 md:h-9 rounded-md border transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] ${
            isSaved
              ? 'bg-[var(--om-accent)] border-[var(--om-accent)] text-white'
              : 'bg-black/85 border-[#333333] text-neutral-200 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 hover:border-white'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Zero-Pill Metadata Footer */}
      <div className="mt-2.5 px-0.5">
        <button
          type="button"
          onClick={() => onPlay(movie)}
          className="block w-full text-left font-sans text-sm font-semibold text-[var(--om-text)] hover:text-[var(--om-accent)] truncate transition-colors"
        >
          {movie.title}
        </button>
        <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[var(--om-text-muted)] tabular-nums truncate">
          {lastSeenLabel ? (
            <span className="truncate">Last seen {lastSeenLabel}</span>
          ) : (
            metaParts.map((part, idx) => (
              <React.Fragment key={`${part}-${idx}`}>
                {idx > 0 && <span aria-hidden="true">/</span>}
                <span>{part}</span>
              </React.Fragment>
            ))
          )}
        </div>
      </div>
    </article>
  );
};

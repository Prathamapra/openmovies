import React from 'react';
import { Trash2 } from 'lucide-react';
import { Movie } from '../types/movie';
import { MoviePoster } from '../components/MoviePoster';
import { readWatchProgress } from '../utils/watchProgress';

interface WatchlistPageProps {
  watchlist: Movie[];
  recentMovies: Movie[];
  onPlayMovie: (movie: Movie) => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
  onClearHistory: () => void;
  onGoDiscover: () => void;
}

export const WatchlistPage: React.FC<WatchlistPageProps> = ({
  watchlist,
  recentMovies,
  onPlayMovie,
  isSaved,
  onToggleSave,
  onClearHistory,
  onGoDiscover,
}) => {
  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 sm:py-10 pb-14 sm:pb-20 space-y-10 sm:space-y-14">
      <section aria-labelledby="watchlist-heading">
        <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--om-border)] pb-5 sm:pb-6">
          <div>
            <h1 id="watchlist-heading" className="font-dot text-2xl sm:text-4xl font-bold tracking-wide text-[var(--om-text)]">
              Your Watchlist
            </h1>
            <p className="mt-1.5 sm:mt-2 text-sm sm:text-[15px] text-[var(--om-text-muted)]">
              Films saved locally in your browser for quick playback.
            </p>
          </div>
          <span className="text-xs text-[var(--om-text-muted)] tabular-nums">
            {watchlist.length} {watchlist.length === 1 ? 'saved film' : 'saved films'}
          </span>
        </header>

        {watchlist.length > 0 ? (
          <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
            {watchlist.map((movie) => (
              <MoviePoster
                key={movie.imdbId}
                movie={movie}
                onPlay={onPlayMovie}
                isSaved={isSaved(movie.imdbId)}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 sm:mt-8 rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-6 py-14 sm:py-16 text-center">
            <h2 className="font-display text-xl font-semibold text-[var(--om-text)]">Your watchlist is empty</h2>
            <p className="mt-2 max-w-md mx-auto text-sm text-[var(--om-text-muted)]">
              Bookmark any film from Home, Discover, or Search to keep it ready here.
            </p>
            <button
              type="button"
              onClick={onGoDiscover}
              className="mt-5 rounded-lg bg-[var(--om-accent)] px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors"
            >
              Explore Discover
            </button>
          </div>
        )}
      </section>

      {recentMovies.length > 0 && (
        <section aria-labelledby="history-heading">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--om-border)] pb-4 mb-5 sm:mb-6">
            <h2 id="history-heading" className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--om-text)]">
              Recently Watched
            </h2>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear history
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
            {recentMovies.map((movie) => (
              <MoviePoster
                key={movie.imdbId}
                movie={movie}
                onPlay={onPlayMovie}
                isSaved={isSaved(movie.imdbId)}
                onToggleSave={onToggleSave}
                progress={readWatchProgress(movie)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

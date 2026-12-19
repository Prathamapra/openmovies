import React, { useEffect, useMemo, useState } from 'react';
import { Search as SearchIcon, X } from 'lucide-react';
import { ANIME_GENRES, CURATED_ANIME } from '../data/movies';
import { Movie } from '../types/movie';
import { MoviePoster } from '../components/MoviePoster';
import { fetchAnimeCatalogClient } from '../utils/anilistClient';

export type AnimeFeed = 'trending' | 'airing' | 'popular' | 'top_rated';

interface AnimePageProps {
  onPlayMovie: (movie: Movie, season?: number, episode?: number) => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
}

const ANIME_FEEDS: { id: AnimeFeed; label: string }[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'airing', label: 'Airing Now' },
  { id: 'popular', label: 'Most Popular' },
  { id: 'top_rated', label: 'Top Rated' },
];

export const AnimePage: React.FC<AnimePageProps> = ({
  onPlayMovie,
  isSaved,
  onToggleSave,
}) => {
  const [selectedFeed, setSelectedFeed] = useState<AnimeFeed>('trending');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [animeList, setAnimeList] = useState<Movie[]>(CURATED_ANIME);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);

    const params = new URLSearchParams();
    params.set('feed', selectedFeed);
    if (selectedGenre !== 'All') params.set('genre', selectedGenre);
    if (debouncedQuery.length >= 2) params.set('q', debouncedQuery);

    (async () => {
      try {
        let items: Movie[] = [];
        try {
          const res = await fetch(`/api/anime?${params.toString()}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as { anime?: Movie[] };
            if (Array.isArray(data.anime)) {
              items = data.anime;
            }
          }
        } catch (err) {
          if ((err as Error).name === 'AbortError') return;
        }

        // Fallback to direct AniList GraphQL (CORS *) if Worker egress is rate-limited/degraded
        if (items.length === 0 && !controller.signal.aborted) {
          items = await fetchAnimeCatalogClient(
            {
              feed: selectedFeed,
              genre: selectedGenre,
              query: debouncedQuery.length >= 2 ? debouncedQuery : undefined,
            },
            controller.signal
          );
        }

        if (cancelled || controller.signal.aborted) return;

        if (items.length > 0) {
          setAnimeList(items);
        } else if (!debouncedQuery && selectedGenre === 'All') {
          setAnimeList(CURATED_ANIME);
        } else {
          setAnimeList([]);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !cancelled) {
          if (!debouncedQuery && selectedGenre === 'All') {
            setAnimeList(CURATED_ANIME);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedFeed, selectedGenre, debouncedQuery]);

  const fallbackMatches = useMemo(() => {
    if (animeList.length > 0 || loading) return animeList;
    const q = debouncedQuery.toLowerCase();
    return CURATED_ANIME.filter((item) => {
      const genreOk =
        selectedGenre === 'All' ||
        item.genres.some((g) => g.toLowerCase() === selectedGenre.toLowerCase());
      const queryOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.cast.toLowerCase().includes(q) ||
        (item.anilistId || '').includes(q);
      return genreOk && queryOk;
    });
  }, [animeList, loading, debouncedQuery, selectedGenre]);

  const resetFilters = () => {
    setSelectedFeed('trending');
    setSelectedGenre('All');
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 sm:py-10 pb-14 sm:pb-20">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--om-border)] pb-5 sm:pb-6">
        <div>
          <h1 className="font-dot text-2xl sm:text-4xl font-bold tracking-wide text-[var(--om-text)]">
            Anime
          </h1>
          <p className="mt-1.5 sm:mt-2 max-w-2xl text-sm sm:text-[15px] text-[var(--om-text-muted)]">
            Watch trending, currently airing, and top-rated anime series and films powered by AniList IDs.
          </p>
        </div>

        {/* Feed Selector */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] overflow-x-auto no-scrollbar max-w-full shrink-0">
          {ANIME_FEEDS.map((tab) => {
            const active = selectedFeed === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedFeed(tab.id)}
                className={`rounded-md px-3.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active ? 'bg-[var(--om-accent)] text-white' : 'text-[#999999] hover:text-neutral-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Search & Genre Toolbar */}
      <div className="mt-5 sm:mt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="relative flex-1 max-w-md">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--om-text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search anime titles (Attack on Titan, Solo Leveling)..."
              aria-label="Search anime"
              className="w-full rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] pl-10 pr-11 py-2.5 min-h-[44px] text-base sm:text-sm text-[var(--om-text)] placeholder:text-[var(--om-text-dim)] focus:border-[var(--om-accent)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear anime search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-md p-1 text-[var(--om-text-muted)] hover:bg-[var(--om-surface-alt)] hover:text-[var(--om-text)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <span className="text-xs text-[var(--om-text-muted)] tabular-nums whitespace-nowrap">
            {loading
              ? 'Loading AniList catalog...'
              : `${fallbackMatches.length} ${fallbackMatches.length === 1 ? 'anime' : 'anime titles'}`}
          </span>
        </div>

        {/* Genre Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 border-b border-[var(--om-border)]" role="tablist" aria-label="Filter anime by genre">
          {ANIME_GENRES.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedGenre(genre)}
                className={`rounded-lg px-3.5 py-2 min-h-[38px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--om-inverted-bg)] text-[var(--om-inverted-text)]'
                    : 'bg-[var(--om-surface)] text-[var(--om-text-muted)] border border-[var(--om-border)] hover:text-[var(--om-text)] hover:border-[var(--om-border-strong)]'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Grid */}
      {loading && fallbackMatches.length === 0 ? (
        <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-2.5 animate-pulse">
              <div className="aspect-[3/4] w-full rounded-lg bg-[var(--om-surface-alt)] border border-[var(--om-border)]" />
              <div className="h-4 w-3/4 rounded bg-[var(--om-surface-alt)]" />
              <div className="h-3 w-1/2 rounded bg-[var(--om-surface-alt)]" />
            </div>
          ))}
        </div>
      ) : fallbackMatches.length > 0 ? (
        <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
          {fallbackMatches.map((item) => (
            <MoviePoster
              key={item.imdbId}
              movie={item}
              onPlay={(selected) => onPlayMovie(selected, 1, 1)}
              isSaved={isSaved(item.imdbId)}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="mt-12 sm:mt-16 flex flex-col items-center justify-center rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-6 py-14 sm:py-16 text-center">
          <h2 className="font-display text-xl font-semibold text-[var(--om-text)]">No anime match your filters</h2>
          <p className="mt-2 max-w-md text-sm text-[var(--om-text-muted)]">
            Try switching to All genres or clearing your search query, or use Stream ID to open any AniList ID directly.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-lg bg-[var(--om-accent)] px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
};

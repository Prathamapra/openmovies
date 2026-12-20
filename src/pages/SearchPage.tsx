import React, { useEffect, useMemo, useState } from 'react';
import { Play, Search as SearchIcon, X } from 'lucide-react';
import { CURATED_ANIME, CURATED_MOVIES, CURATED_TV_SHOWS, findCuratedMovie } from '../data/movies';
import { Movie } from '../types/movie';
import { MoviePoster } from '../components/MoviePoster';
import { extractImdbId } from '../components/DirectStreamModal';
import { fetchAnimeCatalogClient } from '../utils/anilistClient';

interface SearchPageProps {
  onPlayMovie: (movie: Movie, season?: number, episode?: number) => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
}

type SearchTypeFilter = 'all' | 'movie' | 'tv' | 'anime';

const SUGGESTED_QUERIES = [
  'Attack on Titan',
  'The Flash',
  'Solo Leveling',
  'Inception',
  'Breaking Bad',
  'Parasite',
];

export const SearchPage: React.FC<SearchPageProps> = ({
  onPlayMovie,
  isSaved,
  onToggleSave,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<SearchTypeFilter>('all');
  const [liveResults, setLiveResults] = useState<Movie[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);

  const detectedImdbId = useMemo(() => extractImdbId(query), [query]);

  const curatedMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pool = [...CURATED_MOVIES, ...CURATED_TV_SHOWS, ...CURATED_ANIME];
    return pool.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.director && m.director.toLowerCase().includes(q)) ||
        m.cast.toLowerCase().includes(q) ||
        m.imdbId.toLowerCase().includes(q) ||
        (m.anilistId && m.anilistId.includes(q)) ||
        m.genres.some((g) => g.toLowerCase().includes(q)) ||
        (m.languages || []).some((l) => l.toLowerCase().includes(q)) ||
        (m.regions || []).some((r) => r.toLowerCase().includes(q))
    );
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      setIsSearching(false);
      setSearchError(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(false);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error('Search request failed');
        }
        const data = (await res.json()) as { results?: Movie[]; degraded?: boolean };
        const items = Array.isArray(data.results) ? data.results : [];
        let mapped: Movie[] = items.map((item) => {
          const existing = findCuratedMovie(item.imdbId);
          if (existing) {
            return {
              ...existing,
              tmdbId: item.tmdbId || existing.tmdbId,
              anilistId: item.anilistId || existing.anilistId,
              mediaType: item.mediaType || existing.mediaType,
              posterUrl: item.posterUrl || existing.posterUrl,
            };
          }
          const resolvedType =
            item.mediaType === 'anime' ? 'anime' : item.mediaType === 'tv' ? 'tv' : 'movie';
          return {
            imdbId: item.imdbId,
            tmdbId: item.tmdbId,
            anilistId: item.anilistId,
            mediaType: resolvedType,
            title: item.title,
            year: item.year,
            runtime: item.runtime,
            genres:
              item.genres && item.genres.length > 0
                ? item.genres
                : [resolvedType === 'anime' ? 'Anime' : resolvedType === 'tv' ? 'TV Series' : 'Movie'],
            director: item.director,
            cast: item.cast || '',
            synopsis: item.synopsis,
            rating: item.rating,
            posterUrl: item.posterUrl,
            backdropUrl: item.backdropUrl,
            languages: item.languages,
            regions: item.regions,
            totalEpisodes: item.totalEpisodes,
            isLiveResult: true,
          };
        });

        const hasAnime = mapped.some((m) => m.mediaType === 'anime');
        if (!hasAnime && !controller.signal.aborted) {
          const clientAnime = await fetchAnimeCatalogClient(
            { query: trimmed, perPage: 10 },
            controller.signal
          );
          if (clientAnime.length > 0) {
            mapped = [...mapped, ...clientAnime];
          }
        }

        setLiveResults(mapped);
        setSearchError(Boolean(data.degraded && mapped.length === 0));
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          try {
            const clientAnime = await fetchAnimeCatalogClient(
              { query: trimmed, perPage: 10 },
              controller.signal
            );
            setLiveResults(clientAnime);
            setSearchError(clientAnime.length === 0);
          } catch {
            setLiveResults([]);
            setSearchError(true);
          }
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const combinedResults = useMemo(() => {
    const byId = new Map<string, Movie>();
    for (const m of curatedMatches) {
      byId.set(m.imdbId.toLowerCase(), m);
    }
    for (const m of liveResults) {
      const key = m.imdbId.toLowerCase();
      if (!byId.has(key)) {
        byId.set(key, m);
      }
    }
    const all = Array.from(byId.values());
    if (typeFilter === 'all') return all;
    return all.filter((item) => {
      const itemType: 'movie' | 'tv' | 'anime' =
        item.mediaType === 'anime' ? 'anime' : item.mediaType === 'tv' ? 'tv' : 'movie';
      return itemType === typeFilter;
    });
  }, [curatedMatches, liveResults, typeFilter]);

  const handleDirectImdbLaunch = (asType: 'movie' | 'tv') => {
    if (!detectedImdbId) return;
    const match =
      findCuratedMovie(detectedImdbId) ||
      liveResults.find((m) => m.imdbId.toLowerCase() === detectedImdbId);
    if (match) {
      onPlayMovie({ ...match, mediaType: asType }, 1, 1);
      return;
    }
    onPlayMovie(
      {
        imdbId: detectedImdbId,
        mediaType: asType,
        title: `IMDb ${asType === 'tv' ? 'Series' : 'Feature'} (${detectedImdbId})`,
        year: null,
        genres: [asType === 'tv' ? 'TV Series' : 'Direct Stream'],
        cast: '',
        isLiveResult: true,
      },
      1,
      1
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 sm:py-10 pb-14 sm:pb-20">
      <header className="max-w-3xl">
        <h1 className="font-dot text-2xl sm:text-4xl font-bold tracking-wide text-[var(--om-text)]">
          Search Movies, TV &amp; Anime
        </h1>
        <p className="mt-1.5 sm:mt-2 text-sm sm:text-[15px] text-[var(--om-text-muted)]">
          Search across live web catalogs, AniList anime, TV series, languages, regions, or paste an IMDb ID.
        </p>

        {/* Search Input */}
        <div className="relative mt-5 sm:mt-6">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--om-text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, TV shows, anime, or IMDb ID..."
            aria-label="Search movies, TV shows, and anime"
            className="w-full rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] pl-12 pr-12 py-3.5 min-h-[48px] text-base text-[var(--om-text)] placeholder:text-[var(--om-text-dim)] focus:border-[var(--om-accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg p-1.5 text-[var(--om-text-muted)] hover:bg-[var(--om-surface-alt)] hover:text-[var(--om-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Direct IMDb ID Match Banner */}
      {detectedImdbId && (
        <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-4 sm:px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-[var(--om-text)]">
              Direct IMDb ID detected: <span className="font-mono text-[var(--om-text-secondary)]">{detectedImdbId}</span>
            </p>
            <p className="mt-0.5 text-xs text-[var(--om-text-muted)]">
              Launch playback as a Movie or a TV Series (Season 1, Episode 1).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDirectImdbLaunch('movie')}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--om-accent)] px-4 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Watch as Movie
            </button>
            <button
              type="button"
              onClick={() => handleDirectImdbLaunch('tv')}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--om-border-strong)] bg-[var(--om-bg)] px-4 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-[var(--om-text)] hover:border-[var(--om-text)] transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Watch as TV Show
            </button>
          </div>
        </div>
      )}

      {/* Initial State: Quick Searches & Popular Catalog */}
      {query.trim().length === 0 ? (
        <div className="mt-7 sm:mt-8 space-y-8 sm:space-y-10">
          <div>
            <h2 className="text-xs font-medium text-[var(--om-text-muted)] mb-3">Popular searches</h2>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible">
              {SUGGESTED_QUERIES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-3.5 py-2 min-h-[40px] text-xs font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-border-strong)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <section aria-labelledby="quick-anime-heading">
            <h2 id="quick-anime-heading" className="font-display text-xl font-semibold text-[var(--om-text)] mb-4 sm:mb-5">
              Popular Anime
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {CURATED_ANIME.slice(0, 5).map((anime) => (
                <MoviePoster
                  key={anime.imdbId}
                  movie={anime}
                  onPlay={onPlayMovie}
                  isSaved={isSaved(anime.imdbId)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>

          <section aria-labelledby="quick-tv-heading">
            <h2 id="quick-tv-heading" className="font-display text-xl font-semibold text-[var(--om-text)] mb-4 sm:mb-5">
              Popular TV Shows
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {CURATED_TV_SHOWS.slice(0, 5).map((show) => (
                <MoviePoster
                  key={show.imdbId}
                  movie={show}
                  onPlay={onPlayMovie}
                  isSaved={isSaved(show.imdbId)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>

          <section aria-labelledby="quick-pick-heading">
            <h2 id="quick-pick-heading" className="font-display text-xl font-semibold text-[var(--om-text)] mb-4 sm:mb-5">
              Top Rated Movies
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {CURATED_MOVIES.slice(0, 10).map((movie) => (
                <MoviePoster
                  key={movie.imdbId}
                  movie={movie}
                  onPlay={onPlayMovie}
                  isSaved={isSaved(movie.imdbId)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-6 sm:mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="font-display text-lg font-semibold text-[var(--om-text)] truncate">
                {isSearching ? 'Searching web catalogs...' : `Results for "${query.trim()}"`}
              </h2>
              {!isSearching && (
                <span className="text-xs text-[var(--om-text-muted)] tabular-nums shrink-0">
                  {combinedResults.length} {combinedResults.length === 1 ? 'result' : 'results'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] overflow-x-auto no-scrollbar max-w-full w-fit">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'TV Shows' },
                  { id: 'anime', label: 'Anime' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === tab.id
                      ? 'bg-[var(--om-accent)] text-white'
                      : 'text-[var(--om-text-muted)] hover:text-[var(--om-text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {isSearching && combinedResults.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="space-y-2.5 animate-pulse">
                  <div className="aspect-[3/4] w-full rounded-lg bg-[var(--om-surface-alt)] border border-[var(--om-border)]" />
                  <div className="h-4 w-3/4 rounded bg-[var(--om-surface-alt)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--om-surface-alt)]" />
                </div>
              ))}
            </div>
          ) : combinedResults.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {combinedResults.map((movie) => (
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
            <div className="rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-6 py-14 text-center">
              <h3 className="font-display text-lg font-semibold text-[var(--om-text)]">
                {searchError ? 'Live search unavailable' : 'No matching movies, TV shows, or anime found'}
              </h3>
              <p className="mt-2 max-w-md mx-auto text-sm text-[var(--om-text-muted)]">
                Try another title, switch the type filter, or use Stream ID to play an IMDb or AniList ID directly.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_GENRES,
  ALL_LANGUAGES,
  CURATED_MOVIES,
  CURATED_TV_SHOWS,
  REGION_GROUPS,
  matchesRegionGroup,
} from '../data/movies';
import { Movie } from '../types/movie';
import { MoviePoster } from '../components/MoviePoster';

export type DiscoverFeed = 'all' | 'trending' | 'new_releases' | 'top_rated';
export type DiscoverMediaType = 'all' | 'movie' | 'tv';

interface DiscoverPageProps {
  initialGenre?: string;
  initialLanguage?: string;
  initialRegion?: string;
  initialFeed?: DiscoverFeed;
  initialMediaType?: DiscoverMediaType;
  onPlayMovie: (movie: Movie) => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
}

type EraFilter = 'all' | '2020s' | '2010s' | '2000s' | '1990s' | 'classic';
type SortOption = 'popular' | 'rating' | 'newest' | 'title';

const MEDIA_TYPE_TABS: { id: DiscoverMediaType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
];

const FEED_TABS: { id: DiscoverFeed; label: string }[] = [
  { id: 'all', label: 'All & Curated' },
  { id: 'trending', label: 'Trending Now' },
  { id: 'new_releases', label: 'New Releases' },
  { id: 'top_rated', label: 'Top Rated' },
];

const ERA_OPTIONS: { id: EraFilter; label: string }[] = [
  { id: 'all', label: 'All Eras' },
  { id: '2020s', label: '2020s' },
  { id: '2010s', label: '2010s' },
  { id: '2000s', label: '2000s' },
  { id: '1990s', label: '1990s' },
  { id: 'classic', label: 'Pre-1990' },
];

function interleaveUnique(primary: Movie[], secondary: Movie[]): Movie[] {
  const result: Movie[] = [];
  const seen = new Set<string>();
  const max = Math.max(primary.length, secondary.length);

  for (let i = 0; i < max; i++) {
    const a = primary[i];
    if (a && !seen.has(a.imdbId.toLowerCase())) {
      seen.add(a.imdbId.toLowerCase());
      result.push(a);
    }
    const b = secondary[i];
    if (b && !seen.has(b.imdbId.toLowerCase())) {
      seen.add(b.imdbId.toLowerCase());
      result.push(b);
    }
  }
  return result;
}

export const DiscoverPage: React.FC<DiscoverPageProps> = ({
  initialGenre = 'All',
  initialLanguage = 'All Languages',
  initialRegion = 'all',
  initialFeed = 'all',
  initialMediaType = 'all',
  onPlayMovie,
  isSaved,
  onToggleSave,
}) => {
  const [mediaType, setMediaType] = useState<DiscoverMediaType>(initialMediaType);
  const [selectedFeed, setSelectedFeed] = useState<DiscoverFeed>(initialFeed);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [selectedLanguage, setSelectedLanguage] = useState(initialLanguage);
  const [selectedRegion, setSelectedRegion] = useState(initialRegion);
  const [selectedEra, setSelectedEra] = useState<EraFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const [movieCatalog, setMovieCatalog] = useState<Record<Exclude<DiscoverFeed, 'all'>, Movie[]>>({
    trending: [],
    new_releases: [],
    top_rated: [],
  });
  const [tvCatalog, setTvCatalog] = useState<Record<Exclude<DiscoverFeed, 'all'>, Movie[]>>({
    trending: [],
    new_releases: [],
    top_rated: [],
  });
  const [regionalMovies, setRegionalMovies] = useState<Movie[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [loadingRegional, setLoadingRegional] = useState(false);

  useEffect(() => {
    setSelectedGenre(initialGenre);
  }, [initialGenre]);

  useEffect(() => {
    setSelectedLanguage(initialLanguage);
  }, [initialLanguage]);

  useEffect(() => {
    setSelectedRegion(initialRegion);
  }, [initialRegion]);

  useEffect(() => {
    setSelectedFeed(initialFeed);
  }, [initialFeed]);

  useEffect(() => {
    setMediaType(initialMediaType);
  }, [initialMediaType]);

  // Fetch live Trending / New Releases / Top Rated feeds for Movies and/or TV Shows
  useEffect(() => {
    const controller = new AbortController();
    const targetFeeds: Exclude<DiscoverFeed, 'all'>[] =
      selectedFeed === 'all' ? ['trending', 'new_releases', 'top_rated'] : [selectedFeed];

    const missingMovieFeeds =
      mediaType === 'tv' ? [] : targetFeeds.filter((f) => movieCatalog[f].length === 0);
    const missingTvFeeds =
      mediaType === 'movie' ? [] : targetFeeds.filter((f) => tvCatalog[f].length === 0);

    if (missingMovieFeeds.length === 0 && missingTvFeeds.length === 0) return;

    setLoadingFeed(true);
    const requests: Promise<{ kind: 'movie' | 'tv'; feed: Exclude<DiscoverFeed, 'all'>; movies: Movie[] }>[] = [
      ...missingMovieFeeds.map((feed) =>
        fetch(`/api/trending?feed=${feed}&type=movie`, { signal: controller.signal })
          .then((r) => (r.ok ? (r.json() as Promise<{ movies?: Movie[] }>) : { movies: [] }))
          .then((d) => ({
            kind: 'movie' as const,
            feed,
            movies: Array.isArray(d.movies) ? d.movies : [],
          }))
      ),
      ...missingTvFeeds.map((feed) =>
        fetch(`/api/trending?feed=${feed}&type=tv`, { signal: controller.signal })
          .then((r) => (r.ok ? (r.json() as Promise<{ movies?: Movie[] }>) : { movies: [] }))
          .then((d) => ({
            kind: 'tv' as const,
            feed,
            movies: Array.isArray(d.movies) ? d.movies : [],
          }))
      ),
    ];

    Promise.all(requests)
      .then((entries) => {
        setMovieCatalog((prev) => {
          const next = { ...prev };
          for (const entry of entries) {
            if (entry.kind === 'movie') next[entry.feed] = entry.movies;
          }
          return next;
        });
        setTvCatalog((prev) => {
          const next = { ...prev };
          for (const entry of entries) {
            if (entry.kind === 'tv') next[entry.feed] = entry.movies;
          }
          return next;
        });
      })
      .catch(() => {
        // Curated fallback remains available
      })
      .finally(() => setLoadingFeed(false));

    return () => controller.abort();
  }, [selectedFeed, mediaType, movieCatalog, tvCatalog]);

  // Fetch live regional & language catalog whenever a language or region is chosen
  useEffect(() => {
    const hasLangFilter = selectedLanguage !== 'All Languages';
    const hasRegionFilter = selectedRegion !== 'all';

    if (!hasLangFilter && !hasRegionFilter) {
      setRegionalMovies([]);
      setLoadingRegional(false);
      return;
    }

    const controller = new AbortController();
    setLoadingRegional(true);

    const buildParams = (type: 'movie' | 'tv') => {
      const params = new URLSearchParams();
      if (hasLangFilter) params.set('language', selectedLanguage);
      if (hasRegionFilter) params.set('region', selectedRegion);
      params.set('type', type);
      return params.toString();
    };

    const requests: Promise<Movie[]>[] = [];
    if (mediaType !== 'tv') {
      requests.push(
        fetch(`/api/regional?${buildParams('movie')}`, { signal: controller.signal })
          .then((r) => (r.ok ? (r.json() as Promise<{ movies?: Movie[] }>) : { movies: [] }))
          .then((d) => (Array.isArray(d.movies) ? d.movies : []))
      );
    }
    if (mediaType !== 'movie') {
      requests.push(
        fetch(`/api/regional?${buildParams('tv')}`, { signal: controller.signal })
          .then((r) => (r.ok ? (r.json() as Promise<{ movies?: Movie[] }>) : { movies: [] }))
          .then((d) => (Array.isArray(d.movies) ? d.movies : []))
      );
    }

    Promise.all(requests)
      .then((lists) => {
        if (lists.length === 2) {
          setRegionalMovies(interleaveUnique(lists[0], lists[1]));
        } else {
          setRegionalMovies(lists[0] || []);
        }
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setRegionalMovies([]);
        }
      })
      .finally(() => setLoadingRegional(false));

    return () => controller.abort();
  }, [selectedLanguage, selectedRegion, mediaType]);

  const sourcePool = useMemo(() => {
    const hasRegionalActive =
      selectedLanguage !== 'All Languages' || selectedRegion !== 'all';

    if (selectedFeed !== 'all' && !hasRegionalActive) {
      const moviesList = movieCatalog[selectedFeed];
      const showsList = tvCatalog[selectedFeed];
      if (mediaType === 'movie') {
        return moviesList.length > 0 ? moviesList : CURATED_MOVIES;
      }
      if (mediaType === 'tv') {
        return showsList.length > 0 ? showsList : CURATED_TV_SHOWS;
      }
      const combined = interleaveUnique(
        moviesList.length > 0 ? moviesList : CURATED_MOVIES,
        showsList.length > 0 ? showsList : CURATED_TV_SHOWS
      );
      return combined;
    }

    // Merge curated + regional API results + live feeds deduplicated by IMDb ID
    const byId = new Map<string, Movie>();

    const curatedSeed =
      mediaType === 'movie'
        ? CURATED_MOVIES
        : mediaType === 'tv'
          ? CURATED_TV_SHOWS
          : interleaveUnique(CURATED_MOVIES, CURATED_TV_SHOWS);

    for (const m of curatedSeed) {
      byId.set(m.imdbId.toLowerCase(), m);
    }
    for (const m of regionalMovies) {
      const key = m.imdbId.toLowerCase();
      if (!byId.has(key)) byId.set(key, m);
    }
    if (mediaType !== 'tv') {
      for (const m of [...movieCatalog.trending, ...movieCatalog.new_releases, ...movieCatalog.top_rated]) {
        const key = m.imdbId.toLowerCase();
        if (!byId.has(key)) byId.set(key, m);
      }
    }
    if (mediaType !== 'movie') {
      for (const s of [...tvCatalog.trending, ...tvCatalog.new_releases, ...tvCatalog.top_rated]) {
        const key = s.imdbId.toLowerCase();
        if (!byId.has(key)) byId.set(key, s);
      }
    }

    return Array.from(byId.values());
  }, [selectedFeed, mediaType, selectedLanguage, selectedRegion, movieCatalog, tvCatalog, regionalMovies]);

  const filteredMovies = useMemo(() => {
    const filtered = sourcePool.filter((movie) => {
      const itemType: 'movie' | 'tv' = movie.mediaType === 'tv' ? 'tv' : 'movie';
      if (mediaType !== 'all' && itemType !== mediaType) {
        return false;
      }

      if (
        selectedGenre !== 'All' &&
        !movie.genres.some((g) => g.toLowerCase() === selectedGenre.toLowerCase())
      ) {
        return false;
      }

      if (selectedLanguage !== 'All Languages') {
        const langs = (movie.languages || []).map((l) => l.toLowerCase());
        if (!langs.includes(selectedLanguage.toLowerCase())) {
          return false;
        }
      }

      if (!matchesRegionGroup(movie, selectedRegion)) {
        return false;
      }

      const year = movie.year || 0;
      if (selectedEra === '2020s' && (year < 2020 || year > 2029)) return false;
      if (selectedEra === '2010s' && (year < 2010 || year > 2019)) return false;
      if (selectedEra === '2000s' && (year < 2000 || year > 2009)) return false;
      if (selectedEra === '1990s' && (year < 1990 || year > 1999)) return false;
      if (selectedEra === 'classic' && year >= 1990) return false;

      return true;
    });

    if (sortBy === 'popular') {
      return filtered;
    }
    return [...filtered].sort((a, b) => {
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'newest') return (b.year || 0) - (a.year || 0);
      return a.title.localeCompare(b.title);
    });
  }, [sourcePool, mediaType, selectedGenre, selectedLanguage, selectedRegion, selectedEra, sortBy]);

  const resetFilters = () => {
    setMediaType('all');
    setSelectedFeed('all');
    setSelectedGenre('All');
    setSelectedLanguage('All Languages');
    setSelectedRegion('all');
    setSelectedEra('all');
    setSortBy('popular');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 sm:py-10 pb-14 sm:pb-20">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--om-border)] pb-5 sm:pb-6">
        <div>
          <h1 className="font-dot text-2xl sm:text-4xl font-bold tracking-wide text-[var(--om-text)]">
            Discover Movies &amp; TV Shows
          </h1>
          <p className="mt-1.5 sm:mt-2 max-w-2xl text-sm sm:text-[15px] text-[var(--om-text-muted)]">
            Explore live trending films and series by language, region, genre, and era.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0">
          {/* Media Type Selector */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] shrink-0">
            {MEDIA_TYPE_TABS.map((tab) => {
              const active = mediaType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMediaType(tab.id)}
                  className={`rounded-md px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active ? 'bg-[var(--om-inverted-bg)] text-[var(--om-inverted-text)]' : 'text-[var(--om-text-muted)] hover:text-[var(--om-text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Feed Selector */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] overflow-x-auto no-scrollbar max-w-full">
            {FEED_TABS.map((tab) => {
              const active = selectedFeed === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedFeed(tab.id)}
                  className={`rounded-md px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active ? 'bg-[var(--om-accent)] text-white' : 'text-[#999999] hover:text-neutral-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Filter Toolbar */}
      <div className="mt-5 sm:mt-6 space-y-4">
        {/* Genre Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Filter by genre">
          {ALL_GENRES.map((genre) => {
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

        {/* Language, Region, Era & Sort Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 border-b border-[var(--om-border)] pb-5">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full lg:w-auto">
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <label className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 text-xs text-[var(--om-text-muted)]">
                <span className="whitespace-nowrap">Language</span>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full sm:w-auto rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-3 py-2 min-h-[42px] sm:min-h-0 text-base sm:text-xs font-medium text-[var(--om-text-secondary)] focus:border-[var(--om-accent)] focus:outline-none"
                >
                  {ALL_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 text-xs text-[var(--om-text-muted)]">
                <span className="whitespace-nowrap">Region</span>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="w-full sm:w-auto rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-3 py-2 min-h-[42px] sm:min-h-0 text-base sm:text-xs font-medium text-[var(--om-text-secondary)] focus:border-[var(--om-accent)] focus:outline-none"
                >
                  {REGION_GROUPS.map((reg) => (
                    <option key={reg.id} value={reg.id}>
                      {reg.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--om-surface)] border border-[var(--om-border)] overflow-x-auto no-scrollbar max-w-full">
              {ERA_OPTIONS.map((era) => {
                const active = selectedEra === era.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => setSelectedEra(era.id)}
                    className={`rounded-md px-3 py-2 sm:py-1.5 min-h-[36px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active ? 'bg-[var(--om-surface-alt)] text-[var(--om-text)]' : 'text-[var(--om-text-muted)] hover:text-[var(--om-text-secondary)]'
                    }`}
                  >
                    {era.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            <span className="text-xs text-[var(--om-text-muted)] tabular-nums whitespace-nowrap">
              {loadingRegional
                ? 'Loading regional titles...'
                : loadingFeed
                  ? 'Updating feed...'
                  : `${filteredMovies.length} ${filteredMovies.length === 1 ? 'title' : 'titles'}`}
            </span>

            <label className="flex items-center gap-2 text-xs text-[var(--om-text-muted)]">
              <span className="sr-only">Sort titles</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-3 py-2 min-h-[42px] sm:min-h-0 text-base sm:text-xs font-medium text-[var(--om-text-secondary)] focus:border-[var(--om-accent)] focus:outline-none"
              >
                <option value="popular">Trending Order</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Newest First</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {filteredMovies.length > 0 ? (
        <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
          {filteredMovies.map((movie) => (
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
        <div className="mt-12 sm:mt-16 flex flex-col items-center justify-center rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] px-6 py-14 sm:py-16 text-center">
          <h2 className="font-display text-xl font-semibold text-[var(--om-text)]">No titles match these filters</h2>
          <p className="mt-2 max-w-md text-sm text-[var(--om-text-muted)]">
            Try switching between All, Movies, or TV Shows, or resetting language, region, or decade filters.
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

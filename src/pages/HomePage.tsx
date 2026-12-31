import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Download, Globe, Play, ShieldCheck } from 'lucide-react';
import { CURATED_ANIME, CURATED_MOVIES, CURATED_TV_SHOWS } from '../data/movies';
import { Movie } from '../types/movie';
import { MoviePoster } from '../components/MoviePoster';
import { readWatchProgress } from '../utils/watchProgress';
import { BrowserBlockerPanel } from '../components/BrowserBlockerPanel';
import { useApkStatus } from '../hooks/useApkStatus';

interface HomePageProps {
  onPlayMovie: (movie: Movie) => void;
  onExploreFilter: (opts: {
    genre?: string;
    language?: string;
    region?: string;
    feed?: 'all' | 'trending' | 'new_releases' | 'top_rated';
    mediaType?: 'all' | 'movie' | 'tv';
  }) => void;
  onOpenAnime: () => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
  recentMovies: Movie[];
}

const QUICK_LANGUAGES = [
  'Hindi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Korean',
  'Japanese',
  'Spanish',
  'French',
  'English',
];
const QUICK_REGIONS = [
  { id: 'south-asia', label: 'South Asia (India)' },
  { id: 'east-asia', label: 'East Asia' },
  { id: 'europe', label: 'Europe' },
  { id: 'latin-america', label: 'Latin America' },
];

export const HomePage: React.FC<HomePageProps> = ({
  onPlayMovie,
  onExploreFilter,
  onOpenAnime,
  isSaved,
  onToggleSave,
  recentMovies,
}) => {
  const [trendingMovies, setTrendingMovies] = useState<Movie[]>([]);
  const [trendingShows, setTrendingShows] = useState<Movie[]>([]);
  const [trendingAnime, setTrendingAnime] = useState<Movie[]>([]);
  const [newReleases, setNewReleases] = useState<Movie[]>([]);
  const [topRatedWeb, setTopRatedWeb] = useState<Movie[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(true);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const apkStatus = useApkStatus();
  const [blockerHidden, setBlockerHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('openmovies_home_blocker_hidden') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleHomeBlocker = (hide: boolean) => {
    setBlockerHidden(hide);
    try {
      localStorage.setItem('openmovies_home_blocker_hidden', String(hide));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    async function loadFeeds() {
      try {
        const [trendingRes, tvRes, animeRes, newRes, topRes] = await Promise.all([
          fetch('/api/trending?feed=trending&type=movie', { signal: controller.signal }),
          fetch('/api/trending?feed=trending&type=tv', { signal: controller.signal }),
          fetch('/api/anime?feed=trending', { signal: controller.signal }),
          fetch('/api/trending?feed=new_releases&type=movie', { signal: controller.signal }),
          fetch('/api/trending?feed=top_rated&type=movie', { signal: controller.signal }),
        ]);

        const [trendingData, tvData, animeData, newData, topData] = await Promise.all([
          trendingRes.ok ? (trendingRes.json() as Promise<{ movies?: Movie[] }>) : { movies: [] },
          tvRes.ok ? (tvRes.json() as Promise<{ movies?: Movie[] }>) : { movies: [] },
          animeRes.ok ? (animeRes.json() as Promise<{ anime?: Movie[] }>) : { anime: [] },
          newRes.ok ? (newRes.json() as Promise<{ movies?: Movie[] }>) : { movies: [] },
          topRes.ok ? (topRes.json() as Promise<{ movies?: Movie[] }>) : { movies: [] },
        ]);

        if (Array.isArray(trendingData.movies)) setTrendingMovies(trendingData.movies);
        if (Array.isArray(tvData.movies)) setTrendingShows(tvData.movies);
        if (Array.isArray(animeData.anime)) setTrendingAnime(animeData.anime);
        if (Array.isArray(newData.movies)) setNewReleases(newData.movies);
        if (Array.isArray(topData.movies)) setTopRatedWeb(topData.movies);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          // Curated fallback displays cleanly
        }
      } finally {
        setLoadingFeeds(false);
      }
    }

    void loadFeeds();
    return () => controller.abort();
  }, []);

  const heroSlides = useMemo(() => {
    const liveWithArt = trendingMovies.filter((m) => m.backdropUrl || m.posterUrl);
    if (liveWithArt.length > 0) {
      return liveWithArt.slice(0, 4);
    }
    if (loadingFeeds) {
      return [];
    }
    return CURATED_MOVIES.slice(1, 5);
  }, [trendingMovies, loadingFeeds]);

  const safeHeroIndex = heroSlides.length > 0 ? heroIndex % heroSlides.length : 0;
  const activeHero = heroSlides[safeHeroIndex] || null;
  const heroSaved = activeHero ? isSaved(activeHero.imdbId) : false;

  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return;
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [heroSlides.length, heroPaused]);

  const goPrevHero = () => {
    if (heroSlides.length <= 1) return;
    setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const goNextHero = () => {
    if (heroSlides.length <= 1) return;
    setHeroIndex((prev) => (prev + 1) % heroSlides.length);
  };

  const displayedTrending = useMemo(
    () => (trendingMovies.length > 0 ? trendingMovies.slice(0, 10) : CURATED_MOVIES.slice(1, 11)),
    [trendingMovies]
  );

  const displayedTvShows = useMemo(
    () => (trendingShows.length > 0 ? trendingShows.slice(0, 10) : CURATED_TV_SHOWS.slice(0, 10)),
    [trendingShows]
  );

  const displayedAnime = useMemo(
    () => (trendingAnime.length > 0 ? trendingAnime.slice(0, 5) : CURATED_ANIME.slice(0, 5)),
    [trendingAnime]
  );

  const displayedNew = useMemo(
    () => (newReleases.length > 0 ? newReleases.slice(0, 5) : CURATED_MOVIES.slice(2, 7)),
    [newReleases]
  );

  const displayedTop = useMemo(
    () =>
      topRatedWeb.length > 0
        ? topRatedWeb.slice(0, 5)
        : CURATED_MOVIES.filter((m) => (m.rating || 0) >= 8.5).slice(0, 5),
    [topRatedWeb]
  );

  return (
    <div className="pb-12 sm:pb-20">
      {/* Featured 4-Poster Hero Carousel */}
      <section
        aria-label="Featured films"
        className="relative w-full overflow-hidden border-b border-[var(--om-border)] bg-[var(--om-surface)]"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
          setHeroPaused(true);
        }}
        onTouchEnd={(e) => {
          const startX = touchStartXRef.current;
          touchStartXRef.current = null;
          setHeroPaused(false);
          if (startX === null) return;
          const endX = e.changedTouches[0]?.clientX ?? startX;
          const delta = endX - startX;
          if (Math.abs(delta) > 45) {
            if (delta < 0) goNextHero();
            else goPrevHero();
          }
        }}
      >
        <div className="relative min-h-[400px] sm:min-h-[500px] lg:min-h-[580px] w-full flex items-end">
          {!activeHero ? (
            <>
              {/* Clean Loading Skeleton — zero Interstellar flash */}
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--om-surface-alt)] via-[var(--om-surface)] to-[var(--om-bg)] animate-pulse" />
              <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12 lg:py-16">
                <div className="max-w-2xl space-y-4 animate-pulse">
                  <div className="h-4 w-48 rounded bg-[var(--om-border)]/70" />
                  <div className="h-10 sm:h-14 w-3/4 rounded bg-[var(--om-border)]/80" />
                  <div className="space-y-2">
                    <div className="h-4 w-full max-w-xl rounded bg-[var(--om-border)]/60" />
                    <div className="h-4 w-2/3 max-w-md rounded bg-[var(--om-border)]/60" />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <div className="h-11 w-36 rounded-lg bg-[var(--om-accent)]/40" />
                    <div className="h-11 w-40 rounded-lg bg-[var(--om-border)]/70" />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {heroSlides.map((slide, idx) => {
                const isActive = idx === safeHeroIndex;
                const imgSrc = slide.backdropUrl || slide.posterUrl;
                return (
                  <img
                    key={slide.imdbId}
                    src={imgSrc}
                    alt={`${slide.title} backdrop`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (slide.posterUrl && target.src !== slide.posterUrl) {
                        target.src = slide.posterUrl;
                      }
                    }}
                    className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
                      isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  />
                );
              })}

              {/* Measured Contrast Scrims */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/65 to-[#000000]/25"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#000000]/95 via-[#000000]/70 to-transparent"
              />

              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevHero}
                    aria-label="Previous featured title"
                    className="hidden sm:inline-flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-white hover:bg-black/85 hover:border-white transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextHero}
                    aria-label="Next featured title"
                    className="hidden sm:inline-flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-white hover:bg-black/85 hover:border-white transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12 lg:py-16">
                <div className="max-w-2xl space-y-3 sm:space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-300 tabular-nums">
                    <span>
                      {trendingMovies.length > 0
                        ? `Trending #${safeHeroIndex + 1} Worldwide`
                        : `Featured #${safeHeroIndex + 1}`}
                    </span>
                    {activeHero.year && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeHero.year}</span>
                      </>
                    )}
                    {activeHero.genres.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeHero.genres.slice(0, 2).join(', ')}</span>
                      </>
                    )}
                    {activeHero.runtime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeHero.runtime}</span>
                      </>
                    )}
                    {activeHero.languages && activeHero.languages.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeHero.languages[0]}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-neutral-300">{activeHero.imdbId}</span>
                  </div>

                  <h1 className="font-dot text-3xl sm:text-5xl lg:text-6xl font-bold tracking-wide text-white text-balance">
                    {activeHero.title}
                  </h1>

                  {activeHero.synopsis && (
                    <p className="text-sm sm:text-base leading-relaxed text-neutral-300 max-w-xl line-clamp-3">
                      {activeHero.synopsis}
                    </p>
                  )}

                  {activeHero.director && (
                    <p className="text-xs sm:text-sm text-[#999999]">
                      Directed by {activeHero.director}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPlayMovie(activeHero)}
                        className="inline-flex items-center gap-2 rounded-lg bg-[var(--om-accent)] px-5 sm:px-6 py-3 min-h-[44px] text-sm font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000000]"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Watch Now
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSave(activeHero)}
                        className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/70 px-4 sm:px-5 py-3 min-h-[44px] text-sm font-medium text-white hover:border-white hover:bg-black/90 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--om-accent)]"
                      >
                        <Bookmark className={`w-4 h-4 ${heroSaved ? 'fill-current text-[var(--om-accent)]' : ''}`} />
                        {heroSaved ? 'Saved to Watchlist' : 'Add to Watchlist'}
                      </button>
                    </div>
                  </div>
                </div>

                {heroSlides.length > 1 && (
                  <div className="flex items-center gap-2 mt-6" role="tablist" aria-label="Featured slides">
                    {heroSlides.map((slide, idx) => {
                      const active = idx === safeHeroIndex;
                      return (
                        <button
                          key={slide.imdbId}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={`Show ${slide.title}`}
                          onClick={() => setHeroIndex(idx)}
                          className={`h-1.5 rounded-sm transition-all duration-300 ${
                            active ? 'w-10 bg-[var(--om-accent)]' : 'w-4 bg-white/35 hover:bg-white/65'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 space-y-10 sm:space-y-14 mt-7 sm:mt-10">
        {!blockerHidden ? (
          <BrowserBlockerPanel
            variant="home"
            onDismiss={() => handleToggleHomeBlocker(true)}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)]/70 px-4 py-2.5 text-xs text-[var(--om-text-muted)]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--om-accent)] shrink-0" />
              Stop popup ads on all servers without sandboxing
            </span>
            <div className="flex items-center gap-3 shrink-0">
              {apkStatus.available && apkStatus.downloadUrl && (
                <a
                  href={apkStatus.downloadUrl}
                  download="OpenMovies.apk"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--om-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--om-accent-hover)] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Android APK
                </a>
              )}
              <button
                type="button"
                onClick={() => handleToggleHomeBlocker(false)}
                className="font-medium text-[var(--om-text-secondary)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
              >
                {apkStatus.available ? 'Blocker Setup' : 'Get Blocker & Android APK'}
              </button>
            </div>
          </div>
        )}

        {/* Language & Region Quick Bar */}
        <section aria-label="Filter by language or region" className="rounded-lg border border-[var(--om-border)] dot-surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--om-text-secondary)] shrink-0">
            <Globe className="w-4 h-4 text-[var(--om-accent)]" />
            <span>Browse by language or region</span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible">
            {QUICK_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onExploreFilter({ language: lang })}
                className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
              >
                {lang}
              </button>
            ))}
            <span className="hidden sm:inline text-[var(--om-border-strong)]" aria-hidden="true">|</span>
            {QUICK_REGIONS.map((reg) => (
              <button
                key={reg.id}
                type="button"
                onClick={() => onExploreFilter({ region: reg.id })}
                className="rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-text)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
              >
                {reg.label}
              </button>
            ))}
          </div>
        </section>

        {/* Recently Watched */}
        {recentMovies.length > 0 && (
          <section aria-labelledby="recent-heading">
            <div className="flex items-baseline justify-between gap-4 mb-5">
              <h2 id="recent-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
                Continue Watching
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
              {recentMovies.slice(0, 5).map((movie) => (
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

        {/* Trending Now (Live from Web) */}
        <section aria-labelledby="trending-heading">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-5">
            <h2 id="trending-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
              Trending Movies
            </h2>
            <button
              type="button"
              onClick={() => onExploreFilter({ feed: 'trending', mediaType: 'movie' })}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
            >
              View all
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {loadingFeeds && trendingMovies.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-2.5 animate-pulse">
                  <div className="aspect-[3/4] w-full rounded-lg bg-[var(--om-surface-alt)] border border-[var(--om-border)]" />
                  <div className="h-4 w-3/4 rounded bg-[var(--om-surface-alt)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--om-surface-alt)]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {displayedTrending.map((movie) => (
                <MoviePoster
                  key={movie.imdbId}
                  movie={movie}
                  onPlay={onPlayMovie}
                  isSaved={isSaved(movie.imdbId)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          )}
        </section>

        {/* Trending TV Shows */}
        <section aria-labelledby="trending-tv-heading">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-5">
            <h2 id="trending-tv-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
              Trending TV Shows
            </h2>
            <button
              type="button"
              onClick={() => onExploreFilter({ feed: 'trending', mediaType: 'tv' })}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Browse TV
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {loadingFeeds && trendingShows.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-2.5 animate-pulse">
                  <div className="aspect-[3/4] w-full rounded-lg bg-[var(--om-surface-alt)] border border-[var(--om-border)]" />
                  <div className="h-4 w-3/4 rounded bg-[var(--om-surface-alt)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--om-surface-alt)]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
              {displayedTvShows.map((show) => (
                <MoviePoster
                  key={show.imdbId}
                  movie={show}
                  onPlay={onPlayMovie}
                  isSaved={isSaved(show.imdbId)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          )}
        </section>

        {/* Trending Anime */}
        <section aria-labelledby="trending-anime-heading">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-5">
            <h2 id="trending-anime-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
              Trending Anime
            </h2>
            <button
              type="button"
              onClick={onOpenAnime}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Browse anime
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
            {displayedAnime.map((anime) => (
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

        {/* New & Recent Releases */}
        <section aria-labelledby="new-releases-heading">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-5">
            <h2 id="new-releases-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
              Recent Releases
            </h2>
            <button
              type="button"
              onClick={() => onExploreFilter({ feed: 'new_releases' })}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Browse new
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
            {displayedNew.map((movie) => (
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

        {/* Top Rated Worldwide */}
        <section aria-labelledby="top-rated-heading">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-5">
            <h2 id="top-rated-heading" className="font-dot text-xl sm:text-2xl font-bold tracking-wide text-[var(--om-text)]">
              Top Rated Worldwide
            </h2>
            <button
              type="button"
              onClick={() => onExploreFilter({ feed: 'top_rated' })}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--om-text-muted)] hover:text-[var(--om-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Explore top
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-5">
            {displayedTop.map((movie) => (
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
    </div>
  );
};

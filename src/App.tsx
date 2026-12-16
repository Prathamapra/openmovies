import { useCallback, useEffect, useState } from 'react';
import { AppPage, Movie } from './types/movie';
import { Navbar } from './components/Navbar';
import { LogoMark } from './components/Logo';
import { TheaterPlayer } from './components/TheaterPlayer';
import { DirectStreamModal } from './components/DirectStreamModal';
import { HomePage } from './pages/HomePage';
import { DiscoverFeed, DiscoverMediaType, DiscoverPage } from './pages/DiscoverPage';
import { AnimePage } from './pages/AnimePage';
import { SearchPage } from './pages/SearchPage';
import { WatchlistPage } from './pages/WatchlistPage';

const WATCHLIST_STORAGE_KEY = 'openmovies_watchlist_v1';
const HISTORY_STORAGE_KEY = 'openmovies_history_v1';

function readStoredMovies(key: string): Movie[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [previousPage, setPreviousPage] = useState<Exclude<AppPage, 'watch'>>('home');
  const [discoverGenre, setDiscoverGenre] = useState<string>('All');
  const [discoverLanguage, setDiscoverLanguage] = useState<string>('All Languages');
  const [discoverRegion, setDiscoverRegion] = useState<string>('all');
  const [discoverFeed, setDiscoverFeed] = useState<DiscoverFeed>('all');
  const [discoverMediaType, setDiscoverMediaType] = useState<DiscoverMediaType>('all');
  const [activeMovie, setActiveMovie] = useState<Movie | null>(null);
  const [playSeason, setPlaySeason] = useState<number>(1);
  const [playEpisode, setPlayEpisode] = useState<number>(1);
  const [isDirectStreamOpen, setIsDirectStreamOpen] = useState(false);

  const [watchlist, setWatchlist] = useState<Movie[]>(() => readStoredMovies(WATCHLIST_STORAGE_KEY));
  const [recentMovies, setRecentMovies] = useState<Movie[]>(() => readStoredMovies(HISTORY_STORAGE_KEY));

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [watchlist]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(recentMovies));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentMovies]);

  const handleNavigate = useCallback((page: AppPage) => {
    if (page !== 'watch') {
      setActivePage(page);
      setPreviousPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handlePlayMovie = useCallback(
    (movie: Movie, season = 1, episode = 1) => {
      if (activePage !== 'watch') {
        setPreviousPage(activePage);
      }
      setActiveMovie(movie);
      setPlaySeason(Math.max(1, season));
      setPlayEpisode(Math.max(1, episode));
      setActivePage('watch');
      setRecentMovies((prev) => {
        const filtered = prev.filter((m) => m.imdbId.toLowerCase() !== movie.imdbId.toLowerCase());
        return [movie, ...filtered].slice(0, 10);
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activePage]
  );

  const handleExploreFilter = useCallback(
    (opts: {
      genre?: string;
      language?: string;
      region?: string;
      feed?: DiscoverFeed;
      mediaType?: DiscoverMediaType;
    }) => {
      setDiscoverGenre(opts.genre || 'All');
      setDiscoverLanguage(opts.language || 'All Languages');
      setDiscoverRegion(opts.region || 'all');
      setDiscoverFeed(opts.feed || 'all');
      setDiscoverMediaType(opts.mediaType || 'all');
      setPreviousPage('discover');
      setActivePage('discover');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const isSaved = useCallback(
    (imdbId: string) => watchlist.some((m) => m.imdbId.toLowerCase() === imdbId.toLowerCase()),
    [watchlist]
  );

  const handleToggleSave = useCallback((movie: Movie) => {
    setWatchlist((prev) => {
      const exists = prev.some((m) => m.imdbId.toLowerCase() === movie.imdbId.toLowerCase());
      if (exists) {
        return prev.filter((m) => m.imdbId.toLowerCase() !== movie.imdbId.toLowerCase());
      }
      return [movie, ...prev];
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setRecentMovies([]);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#070709] text-[#F4F4F5]">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        onOpenDirectStream={() => setIsDirectStreamOpen(true)}
      />

      <main className="flex-1">
        {activePage === 'watch' && activeMovie ? (
          <TheaterPlayer
            movie={activeMovie}
            initialSeason={playSeason}
            initialEpisode={playEpisode}
            onBack={() => handleNavigate(previousPage)}
            onPlayMovie={handlePlayMovie}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
          />
        ) : activePage === 'discover' ? (
          <DiscoverPage
            initialGenre={discoverGenre}
            initialLanguage={discoverLanguage}
            initialRegion={discoverRegion}
            initialFeed={discoverFeed}
            initialMediaType={discoverMediaType}
            onPlayMovie={handlePlayMovie}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
          />
        ) : activePage === 'anime' ? (
          <AnimePage
            onPlayMovie={handlePlayMovie}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
          />
        ) : activePage === 'search' ? (
          <SearchPage
            onPlayMovie={handlePlayMovie}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
          />
        ) : activePage === 'watchlist' ? (
          <WatchlistPage
            watchlist={watchlist}
            recentMovies={recentMovies}
            onPlayMovie={handlePlayMovie}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
            onClearHistory={handleClearHistory}
            onGoDiscover={() => handleNavigate('discover')}
          />
        ) : (
          <HomePage
            onPlayMovie={handlePlayMovie}
            onExploreFilter={handleExploreFilter}
            onOpenAnime={() => handleNavigate('anime')}
            isSaved={isSaved}
            onToggleSave={handleToggleSave}
            recentMovies={recentMovies}
          />
        )}
      </main>

      <footer className="border-t border-zinc-800/80 bg-[#070709] pb-16 md:pb-0">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="inline-flex items-center gap-2 text-zinc-400">
            <LogoMark className="w-5 h-5 shrink-0" />
            <span>Open Movies · Movies, TV Shows &amp; Anime</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-zinc-300 transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('discover')}
              className="hover:text-zinc-300 transition-colors"
            >
              Discover
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('anime')}
              className="hover:text-zinc-300 transition-colors"
            >
              Anime
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('search')}
              className="hover:text-zinc-300 transition-colors"
            >
              Search
            </button>
          </div>
        </div>
      </footer>

      <DirectStreamModal
        isOpen={isDirectStreamOpen}
        onClose={() => setIsDirectStreamOpen(false)}
        onPlayMovie={handlePlayMovie}
      />
    </div>
  );
}

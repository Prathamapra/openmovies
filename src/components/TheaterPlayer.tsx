import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCw,
  Shield,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { CURATED_ANIME, CURATED_MOVIES, CURATED_TV_SHOWS } from '../data/movies';
import { EpisodeInfo, Movie } from '../types/movie';
import { MoviePoster } from './MoviePoster';
import {
  AnimeTmdbMapping,
  fetchAnimeByIdClient,
  fetchAnimeMappingClient,
} from '../utils/anilistClient';

interface TheaterPlayerProps {
  movie: Movie;
  initialSeason?: number;
  initialEpisode?: number;
  onBack: () => void;
  onPlayMovie: (movie: Movie) => void;
  isSaved: (imdbId: string) => boolean;
  onToggleSave: (movie: Movie) => void;
}

interface VidriftBuildOpts {
  title?: string;
  poster?: string;
  dub?: boolean;
}

interface MovieStreamSource {
  id: string;
  label: string;
  requiresTmdb?: boolean;
  requiresUnsandboxed?: boolean;
  getUrl: (ids: { imdbId: string; tmdbId?: string; title?: string; poster?: string }) => string | null;
}

interface TvStreamSource {
  id: string;
  label: string;
  requiresTmdb?: boolean;
  requiresUnsandboxed?: boolean;
  getUrl: (
    ids: { imdbId: string; tmdbId?: string; title?: string; poster?: string },
    season: number,
    episode: number
  ) => string | null;
}

interface AnimeStreamSource {
  id: string;
  label: string;
  requiresUnsandboxed?: boolean;
  getUrl: (anilistId: string, episode: number, opts?: VidriftBuildOpts) => string;
}

type ShieldMode = 'smart' | 'strict' | 'off';

const VIDRIFT_ORIGIN = 'https://embed.vidrift.net';
const ADGUARD_DOH_URL = 'https://dns.adguard-dns.com/dns-query';
const ADGUARD_DOT_HOST = 'dns.adguard-dns.com';

const pickImdbOrTmdb = (imdbId: string, tmdbId?: string): string | null => {
  if (/^tt\d+$/i.test(imdbId)) return imdbId;
  return tmdbId || null;
};

const buildVidriftUrl = (path: string, opts: VidriftBuildOpts = {}): string => {
  const params = new URLSearchParams();
  if (
    opts.title &&
    opts.title.trim() &&
    !/^IMDb (?:Feature|Series) \(tt\d+\)$/i.test(opts.title.trim())
  ) {
    params.set('title', opts.title.trim());
  }
  params.set('brandColor', 'e11d48');
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    params.set('brandLogo', `${window.location.origin}/favicon.svg`);
    params.set('watermark', '1');
  }
  if (opts.poster && /^https:\/\//i.test(opts.poster)) {
    params.set('poster', opts.poster);
  }
  params.set('download', '1');
  params.set('fs', 'parent');
  params.set('mobileSheets', 'fullscreen');
  if (opts.dub) {
    params.set('dub', '1');
  }
  return `${VIDRIFT_ORIGIN}/embed/${path}?${params.toString()}`;
};

const MOVIE_STREAM_SOURCES: MovieStreamSource[] = [
  {
    id: 'vidrift-movie',
    label: 'Server 1 · Vidrift',
    requiresTmdb: true,
    requiresUnsandboxed: true,
    getUrl: ({ tmdbId, title, poster }) =>
      tmdbId ? buildVidriftUrl(`movie/${encodeURIComponent(tmdbId)}`, { title, poster }) : null,
  },
  {
    id: 'multiembed-movie',
    label: 'Server 2 · MultiEmbed',
    getUrl: ({ imdbId, tmdbId }) =>
      /^tt\d+$/i.test(imdbId)
        ? `https://multiembed.mov/?video_id=${encodeURIComponent(imdbId)}`
        : tmdbId
          ? `https://multiembed.mov/?video_id=${encodeURIComponent(tmdbId)}&tmdb=1`
          : null,
  },
  {
    id: 'apiplayer-movie',
    label: 'Server 3 · ApiPlayer',
    requiresTmdb: true,
    getUrl: ({ tmdbId }) =>
      tmdbId
        ? `https://apiplayer.ru/embed/movie/${encodeURIComponent(tmdbId)}?autoplay=1&lang=en`
        : null,
  },
  {
    id: '2embed',
    label: 'Server 4 · 2Embed',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://www.2embed.cc/embed/${encodeURIComponent(id)}` : null;
    },
  },
  {
    id: 'vidsrc-mov',
    label: 'Server 5 · VidSrc.mov',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://vidsrc.mov/embed/movie/${encodeURIComponent(id)}` : null;
    },
  },
  {
    id: 'vidsrc-buzz',
    label: 'Server 6 · VidSrc.buzz',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://vidsrc.buzz/embed/movie/${encodeURIComponent(id)}` : null;
    },
  },
  {
    id: '111movies',
    label: 'Server 7 · 111Movies',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://111movies.net/movie/${encodeURIComponent(id)}` : null;
    },
  },
];

const TV_STREAM_SOURCES: TvStreamSource[] = [
  {
    id: 'vidrift-tv',
    label: 'Server 1 · Vidrift',
    requiresTmdb: true,
    requiresUnsandboxed: true,
    getUrl: ({ tmdbId, title, poster }, s, e) =>
      tmdbId
        ? buildVidriftUrl(`tv/${encodeURIComponent(tmdbId)}/${s}/${e}`, { title, poster })
        : null,
  },
  {
    id: 'multiembed-tv',
    label: 'Server 2 · MultiEmbed',
    getUrl: ({ imdbId, tmdbId }, s, e) =>
      /^tt\d+$/i.test(imdbId)
        ? `https://multiembed.mov/?video_id=${encodeURIComponent(imdbId)}&s=${s}&e=${e}`
        : tmdbId
          ? `https://multiembed.mov/?video_id=${encodeURIComponent(tmdbId)}&tmdb=1&s=${s}&e=${e}`
          : null,
  },
  {
    id: 'apiplayer-tv',
    label: 'Server 3 · ApiPlayer',
    requiresTmdb: true,
    getUrl: ({ tmdbId }, s, e) =>
      tmdbId
        ? `https://apiplayer.ru/embed/tv/${encodeURIComponent(tmdbId)}/${s}/${e}?autoplay=1&lang=en`
        : null,
  },
  {
    id: '111movies-tv',
    label: 'Server 4 · 111Movies',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }, s, e) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://111movies.net/tv/${encodeURIComponent(id)}/${s}/${e}` : null;
    },
  },
  {
    id: 'vidsrc-mov-tv',
    label: 'Server 5 · VidSrc.mov',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }, s, e) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://vidsrc.mov/embed/tv/${encodeURIComponent(id)}/${s}/${e}` : null;
    },
  },
  {
    id: 'vidsrc-buzz-tv',
    label: 'Server 6 · VidSrc.buzz',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }, s, e) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://vidsrc.buzz/embed/tv/${encodeURIComponent(id)}/${s}/${e}` : null;
    },
  },
  {
    id: '2embed-tv',
    label: 'Server 7 · 2Embed',
    requiresUnsandboxed: true,
    getUrl: ({ imdbId, tmdbId }, s, e) => {
      const id = pickImdbOrTmdb(imdbId, tmdbId);
      return id ? `https://www.2embed.cc/embedtv/${encodeURIComponent(id)}&s=${s}&e=${e}` : null;
    },
  },
];

const ANIME_STREAM_SOURCES: AnimeStreamSource[] = [
  {
    id: 'vidrift-anime',
    label: 'Server 1 · Vidrift',
    requiresUnsandboxed: true,
    getUrl: (anilistId, episode, opts) =>
      buildVidriftUrl(`anilist/${encodeURIComponent(anilistId)}/${episode}`, opts),
  },
];

export const TheaterPlayer: React.FC<TheaterPlayerProps> = ({
  movie,
  initialSeason = 1,
  initialEpisode = 1,
  onBack,
  onPlayMovie,
  isSaved,
  onToggleSave,
}) => {
  const [theaterWide, setTheaterWide] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isNestedPreview, setIsNestedPreview] = useState(false);
  const [enrichedMovie, setEnrichedMovie] = useState<Movie>(movie);
  const [resolvingDetails, setResolvingDetails] = useState(false);
  const [manualTmdbInput, setManualTmdbInput] = useState('');
  const [shieldMode, setShieldMode] = useState<ShieldMode>(() => {
    try {
      const storedMode = localStorage.getItem('openmovies_shield_mode');
      if (storedMode === 'smart' || storedMode === 'strict' || storedMode === 'off') {
        return storedMode;
      }
      const legacy = localStorage.getItem('openmovies_popup_shield');
      if (legacy === 'false') return 'off';
      return 'smart';
    } catch {
      return 'smart';
    }
  });
  const [showAdBlockerPanel, setShowAdBlockerPanel] = useState(false);
  const [showDownloadPanel, setShowDownloadPanel] = useState(false);
  const [showStreamripEmbed, setShowStreamripEmbed] = useState(false);
  const [blockedPopupsCount, setBlockedPopupsCount] = useState(0);
  const [escapedTabsCount, setEscapedTabsCount] = useState(0);
  const [popupNoticeDismissed, setPopupNoticeDismissed] = useState(false);
  const [copiedDns, setCopiedDns] = useState<'doh' | 'dot' | null>(null);

  const isAnime = enrichedMovie.mediaType === 'anime';
  const isTv = enrichedMovie.mediaType === 'tv';

  const [movieSourceId, setMovieSourceId] = useState<string>(MOVIE_STREAM_SOURCES[0].id);
  const [tvSourceId, setTvSourceId] = useState<string>(TV_STREAM_SOURCES[0].id);
  const [animeSourceId, setAnimeSourceId] = useState<string>(ANIME_STREAM_SOURCES[0].id);
  const [season, setSeason] = useState<number>(initialSeason);
  const [episode, setEpisode] = useState<number>(initialEpisode);
  const [syncedEpisode, setSyncedEpisode] = useState<{ season: number; episode: number } | null>(
    null
  );
  const [animeDub, setAnimeDub] = useState<boolean>(false);
  const [animeTmdbMapping, setAnimeTmdbMapping] = useState<AnimeTmdbMapping | null>(null);
  const [vidriftResolvedTarget, setVidriftResolvedTarget] = useState<{
    tmdbId: string;
    mediaType: 'movie' | 'tv';
    season?: number;
    episode?: number;
  } | null>(null);
  const [playerFillActive, setPlayerFillActive] = useState<boolean>(false);
  const playerBoxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setEnrichedMovie(movie);
    setSeason(initialSeason);
    setEpisode(initialEpisode);
    setSyncedEpisode(null);
    setAnimeTmdbMapping(null);
    setVidriftResolvedTarget(null);
    setPlayerFillActive(false);
    setShowStreamripEmbed(false);
    setManualTmdbInput('');

    const isItemAnime = movie.mediaType === 'anime';

    if (isItemAnime) {
      const alId = movie.anilistId || movie.imdbId.replace(/^al-/i, '');
      if (!/^\d+$/.test(alId)) return;

      const controller = new AbortController();
      let cancelled = false;

      fetchAnimeMappingClient(alId, controller.signal).then((mapping) => {
        if (mapping && !cancelled && !controller.signal.aborted) {
          setAnimeTmdbMapping(mapping);
        }
      });

      const needsAnime = !movie.synopsis || !movie.episodes?.length || !movie.totalEpisodes;
      if (!needsAnime) {
        return () => {
          cancelled = true;
          controller.abort();
        };
      }

      setResolvingDetails(true);
      (async () => {
        try {
          let remote: Partial<Movie> | null = null;
          try {
            const res = await fetch(`/api/anime/${encodeURIComponent(alId)}`, {
              signal: controller.signal,
            });
            if (res.ok) {
              const data = (await res.json()) as { anime?: Partial<Movie> | null };
              remote = data?.anime || null;
            }
          } catch (err) {
            if ((err as Error).name === 'AbortError') return;
          }

          if (!remote && !controller.signal.aborted) {
            remote = await fetchAnimeByIdClient(alId, controller.signal);
          }

          if (!remote || cancelled || controller.signal.aborted) return;

          setEnrichedMovie((prev) => ({
            ...prev,
            anilistId: prev.anilistId || remote?.anilistId || alId,
            title: remote?.title || prev.title,
            year: remote?.year ?? prev.year,
            runtime: prev.runtime || remote?.runtime,
            genres:
              remote?.genres && remote.genres.length > 0 ? remote.genres : prev.genres,
            director: prev.director || remote?.director,
            cast: prev.cast || remote?.cast || '',
            synopsis: prev.synopsis || remote?.synopsis,
            rating: prev.rating ?? remote?.rating,
            posterUrl: prev.posterUrl || remote?.posterUrl,
            backdropUrl: prev.backdropUrl || remote?.backdropUrl,
            totalEpisodes: prev.totalEpisodes ?? remote?.totalEpisodes,
            episodes: prev.episodes?.length ? prev.episodes : remote?.episodes,
          }));
        } catch {
          // Keep existing anime metadata
        } finally {
          if (!cancelled) {
            setResolvingDetails(false);
          }
        }
      })();

      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    const needsDetails =
      !movie.tmdbId ||
      !movie.synopsis ||
      !movie.director ||
      !movie.languages?.length ||
      !movie.regions?.length ||
      (movie.mediaType === 'tv' && !movie.episodes?.length);

    if (!needsDetails || !/^tt\d+$/i.test(movie.imdbId)) return;

    const controller = new AbortController();
    setResolvingDetails(true);
    const typeQuery = movie.mediaType ? `?type=${movie.mediaType}` : '';
    fetch(`/api/imdb/${encodeURIComponent(movie.imdbId)}${typeQuery}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { movie?: Partial<Movie> | null } | null) => {
        if (!data?.movie) return;
        const remote = data.movie;
        setEnrichedMovie((prev) => ({
          ...prev,
          tmdbId: prev.tmdbId || remote.tmdbId,
          mediaType: prev.mediaType || remote.mediaType,
          title:
            remote.title && !/^IMDb (?:Feature|Series) \(tt\d+\)$/i.test(remote.title)
              ? remote.title
              : prev.title,
          year: prev.year ?? remote.year,
          runtime: prev.runtime || remote.runtime,
          genres:
            prev.genres.length > 1 ||
            (prev.genres[0] && prev.genres[0] !== 'Movie' && prev.genres[0] !== 'TV Series')
              ? prev.genres
              : remote.genres && remote.genres.length > 0
                ? remote.genres
                : prev.genres,
          director: prev.director || remote.director,
          cast: prev.cast || remote.cast || '',
          synopsis: prev.synopsis || remote.synopsis,
          rating: prev.rating ?? remote.rating,
          posterUrl: prev.posterUrl || remote.posterUrl,
          languages: prev.languages?.length ? prev.languages : remote.languages,
          regions: prev.regions?.length ? prev.regions : remote.regions,
          awards: prev.awards || remote.awards,
          episodes: prev.episodes?.length ? prev.episodes : remote.episodes,
        }));
      })
      .catch(() => {
        // Keep existing metadata on network failure
      })
      .finally(() => setResolvingDetails(false));

    return () => controller.abort();
  }, [movie, initialSeason, initialEpisode]);

  useEffect(() => {
    setVidriftResolvedTarget(null);
  }, [season, episode]);

  useEffect(() => {
    try {
      setIsNestedPreview(window.self !== window.top);
    } catch {
      setIsNestedPreview(true);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('openmovies_shield_mode', shieldMode);
    } catch {
      // Ignore storage errors
    }
  }, [shieldMode]);

  useEffect(() => {
    if (shieldMode === 'off') return;
    const originalOpen = window.open;
    window.open = (() => {
      setBlockedPopupsCount((c) => c + 1);
      return null;
    }) as typeof window.open;
    return () => {
      window.open = originalOpen;
    };
  }, [shieldMode]);

  useEffect(() => {
    if (shieldMode === 'off') return;
    const handleBlur = () => {
      if (document.activeElement === iframeRef.current) {
        setTimeout(() => {
          if (document.hidden) {
            setEscapedTabsCount((c) => c + 1);
            setPopupNoticeDismissed(false);
            try {
              window.focus();
            } catch {
              // Ignore browser focus restriction
            }
          }
        }, 120);
      }
    };
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [shieldMode]);

  const seasonsList = useMemo(() => {
    const eps = enrichedMovie.episodes || [];
    if (eps.length === 0) return [1];
    return Array.from(new Set(eps.map((e) => e.season))).sort((a, b) => a - b);
  }, [enrichedMovie.episodes]);

  const displaySeason = syncedEpisode ? syncedEpisode.season : season;
  const displayEpisode = syncedEpisode ? syncedEpisode.episode : episode;

  const seasonEpisodes = useMemo<EpisodeInfo[]>(() => {
    if (isAnime) {
      if (enrichedMovie.episodes && enrichedMovie.episodes.length > 0) {
        return enrichedMovie.episodes;
      }
      const count = enrichedMovie.totalEpisodes || 0;
      if (count > 0) {
        return Array.from({ length: Math.min(count, 300) }, (_, idx) => ({
          season: 1,
          episode: idx + 1,
          title: `Episode ${idx + 1}`,
        }));
      }
      return [];
    }
    const eps = enrichedMovie.episodes || [];
    return eps.filter((e) => e.season === displaySeason).sort((a, b) => a.episode - b.episode);
  }, [enrichedMovie.episodes, enrichedMovie.totalEpisodes, displaySeason, isAnime]);

  const currentEpisodeMeta = useMemo(() => {
    return seasonEpisodes.find((e) => e.episode === displayEpisode) || null;
  }, [seasonEpisodes, displayEpisode]);

  const activeMovieSource =
    MOVIE_STREAM_SOURCES.find((s) => s.id === movieSourceId) || MOVIE_STREAM_SOURCES[0];
  const activeTvSource =
    TV_STREAM_SOURCES.find((s) => s.id === tvSourceId) || TV_STREAM_SOURCES[0];
  const activeAnimeSource =
    ANIME_STREAM_SOURCES.find((s) => s.id === animeSourceId) || ANIME_STREAM_SOURCES[0];

  const resolvedAnilistId =
    enrichedMovie.anilistId || enrichedMovie.imdbId.replace(/^al-/i, '');

  const embedPoster = enrichedMovie.backdropUrl || enrichedMovie.posterUrl;

  const embedUrl: string | null = isAnime
    ? activeAnimeSource.getUrl(resolvedAnilistId, episode, {
        title: enrichedMovie.title,
        poster: embedPoster,
        dub: animeDub,
      })
    : isTv
      ? activeTvSource.getUrl(
          {
            imdbId: enrichedMovie.imdbId,
            tmdbId: enrichedMovie.tmdbId,
            title: enrichedMovie.title,
            poster: embedPoster,
          },
          season,
          episode
        )
      : activeMovieSource.getUrl({
          imdbId: enrichedMovie.imdbId,
          tmdbId: enrichedMovie.tmdbId,
          title: enrichedMovie.title,
          poster: embedPoster,
        });

  const vidriftDownloadUrl: string | null = isAnime
    ? ANIME_STREAM_SOURCES[0].getUrl(resolvedAnilistId, displayEpisode, {
        title: enrichedMovie.title,
        poster: embedPoster,
        dub: animeDub,
      })
    : isTv
      ? TV_STREAM_SOURCES[0].getUrl(
          {
            imdbId: enrichedMovie.imdbId,
            tmdbId: enrichedMovie.tmdbId,
            title: enrichedMovie.title,
            poster: embedPoster,
          },
          displaySeason,
          displayEpisode
        )
      : MOVIE_STREAM_SOURCES[0].getUrl({
          imdbId: enrichedMovie.imdbId,
          tmdbId: enrichedMovie.tmdbId,
          title: enrichedMovie.title,
          poster: embedPoster,
        });

  const streamripUrl: string | null = useMemo(() => {
    if (isAnime) {
      if (vidriftResolvedTarget?.tmdbId) {
        if (vidriftResolvedTarget.mediaType === 'movie') {
          return `https://streamrip.fun/movie/${encodeURIComponent(vidriftResolvedTarget.tmdbId)}`;
        }
        const s = vidriftResolvedTarget.season || 1;
        const ep = vidriftResolvedTarget.episode || displayEpisode;
        return `https://streamrip.fun/tv/${encodeURIComponent(vidriftResolvedTarget.tmdbId)}/${s}/${ep}`;
      }
      if (animeTmdbMapping?.tmdbId) {
        if (animeTmdbMapping.mediaType === 'movie') {
          return `https://streamrip.fun/movie/${encodeURIComponent(animeTmdbMapping.tmdbId)}`;
        }
        const mappedEp = animeTmdbMapping.episodes[displayEpisode] || {
          season: 1,
          episode: displayEpisode,
        };
        return `https://streamrip.fun/tv/${encodeURIComponent(animeTmdbMapping.tmdbId)}/${mappedEp.season}/${mappedEp.episode}`;
      }
      if (enrichedMovie.tmdbId) {
        return `https://streamrip.fun/tv/${encodeURIComponent(enrichedMovie.tmdbId)}/1/${displayEpisode}`;
      }
      return /^\d+$/.test(resolvedAnilistId)
        ? `https://streamrip.fun/anime/${encodeURIComponent(resolvedAnilistId)}/${displayEpisode}`
        : null;
    }

    if (!enrichedMovie.tmdbId) return null;
    return isTv
      ? `https://streamrip.fun/tv/${encodeURIComponent(enrichedMovie.tmdbId)}/${displaySeason}/${displayEpisode}`
      : `https://streamrip.fun/movie/${encodeURIComponent(enrichedMovie.tmdbId)}`;
  }, [
    isAnime,
    isTv,
    vidriftResolvedTarget,
    animeTmdbMapping,
    enrichedMovie.tmdbId,
    resolvedAnilistId,
    displaySeason,
    displayEpisode,
  ]);

  const progressStorageKey = useMemo(() => {
    if (isAnime) {
      return `openmovies_pos:al:${resolvedAnilistId}:${displayEpisode}`;
    }
    const baseId = enrichedMovie.tmdbId || enrichedMovie.imdbId;
    return isTv
      ? `openmovies_pos:tv:${baseId}:${displaySeason}:${displayEpisode}`
      : `openmovies_pos:movie:${baseId}`;
  }, [
    isAnime,
    isTv,
    resolvedAnilistId,
    enrichedMovie.tmdbId,
    enrichedMovie.imdbId,
    displaySeason,
    displayEpisode,
  ]);

  useEffect(() => {
    const getEventKey = (data: Record<string, unknown>) => {
      const al = data.anilist as { id?: number | string; episode?: number } | null | undefined;
      if (al && al.id) {
        return `openmovies_pos:al:${al.id}:${al.episode || 1}`;
      }
      const tid = data.tmdbId ? String(data.tmdbId) : enrichedMovie.tmdbId || enrichedMovie.imdbId;
      if (data.mediaType === 'tv' || isTv) {
        const s = typeof data.season === 'number' ? data.season : displaySeason;
        const ep = typeof data.episode === 'number' ? data.episode : displayEpisode;
        return `openmovies_pos:tv:${tid}:${s}:${ep}`;
      }
      return `openmovies_pos:movie:${tid}`;
    };

    const handleMessage = (e: MessageEvent) => {
      if (e.origin !== VIDRIFT_ORIGIN || !e.data || typeof e.data !== 'object') return;
      const data = e.data as Record<string, unknown>;

      if (data.tmdbId) {
        const tid = String(data.tmdbId).trim();
        if (/^\d+$/.test(tid)) {
          const mt = data.mediaType === 'movie' ? 'movie' : 'tv';
          setVidriftResolvedTarget({
            tmdbId: tid,
            mediaType: mt,
            season: typeof data.season === 'number' ? data.season : undefined,
            episode: typeof data.episode === 'number' ? data.episode : undefined,
          });
        }
      }

      if (data.type === 'vidrift:progress') {
        const ct = typeof data.currentTime === 'number' ? data.currentTime : 0;
        if (ct > 5) {
          try {
            localStorage.setItem(getEventKey(data), String(Math.floor(ct)));
          } catch {
            // Ignore storage quota errors
          }
        }
        return;
      }

      if (data.type === 'vidrift:ended') {
        try {
          localStorage.removeItem(getEventKey(data));
        } catch {
          // Ignore storage errors
        }
        return;
      }

      if (data.type === 'vidrift:episode') {
        const nextSeason = typeof data.season === 'number' ? data.season : displaySeason;
        const nextEp = typeof data.episode === 'number' ? data.episode : displayEpisode;
        setSyncedEpisode({ season: nextSeason, episode: nextEp });
        return;
      }

      if (data.type === 'vidrift:fullscreen') {
        const on = Boolean(data.on);
        const fill = Boolean(data.fill);
        if (fill || playerFillActive) {
          setPlayerFillActive(on);
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'vidrift:fullscreen-state', on },
            VIDRIFT_ORIGIN
          );
        } else if (on) {
          playerBoxRef.current?.requestFullscreen?.().catch(() => {
            // Fallback to CSS fill if Fullscreen API is unavailable (e.g. iPhone)
            setPlayerFillActive(true);
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'vidrift:fullscreen-state', on: true },
              VIDRIFT_ORIGIN
            );
          });
        } else if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };

    const handleFullscreenChange = () => {
      const isFs = Boolean(
        playerBoxRef.current && document.fullscreenElement === playerBoxRef.current
      );
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'vidrift:fullscreen-state', on: isFs },
        VIDRIFT_ORIGIN
      );
    };

    window.addEventListener('message', handleMessage);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      window.removeEventListener('message', handleMessage);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [enrichedMovie.tmdbId, enrichedMovie.imdbId, isTv, displaySeason, displayEpisode, playerFillActive]);

  const relatedItems = useMemo(() => {
    const pool = isAnime ? CURATED_ANIME : isTv ? CURATED_TV_SHOWS : CURATED_MOVIES;
    const targetGenres = new Set(enrichedMovie.genres.map((g) => g.toLowerCase()));
    return pool
      .filter((m) => m.imdbId !== enrichedMovie.imdbId)
      .sort((a, b) => {
        const aMatches = a.genres.filter((g) => targetGenres.has(g.toLowerCase())).length;
        const bMatches = b.genres.filter((g) => targetGenres.has(g.toLowerCase())).length;
        return bMatches - aMatches || (b.rating || 0) - (a.rating || 0);
      })
      .slice(0, 5);
  }, [enrichedMovie, isTv, isAnime]);

  const primaryIdToCopy = isAnime ? resolvedAnilistId : enrichedMovie.imdbId;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(primaryIdToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleCopyDns = async (kind: 'doh' | 'dot') => {
    try {
      await navigator.clipboard.writeText(kind === 'doh' ? ADGUARD_DOH_URL : ADGUARD_DOT_HOST);
      setCopiedDns(kind);
      setTimeout(() => setCopiedDns(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleSetShieldMode = (mode: ShieldMode) => {
    setShieldMode(mode);
    setFrameKey((k) => k + 1);
  };

  const handleCycleShieldMode = () => {
    const next: ShieldMode =
      shieldMode === 'smart' ? 'strict' : shieldMode === 'strict' ? 'off' : 'smart';
    handleSetShieldMode(next);
  };

  const handleStepEpisode = (delta: number) => {
    setSyncedEpisode(null);
    if (isAnime) {
      const maxEp = enrichedMovie.totalEpisodes || Number.MAX_SAFE_INTEGER;
      setEpisode((prev) => Math.min(maxEp, Math.max(1, prev + delta)));
      return;
    }
    const eps = enrichedMovie.episodes || [];
    if (eps.length > 0) {
      const idx = eps.findIndex(
        (e) => e.season === displaySeason && e.episode === displayEpisode
      );
      if (idx !== -1) {
        const nextEp = eps[idx + delta];
        if (nextEp) {
          setSeason(nextEp.season);
          setEpisode(nextEp.episode);
          return;
        }
      }
    }
    setEpisode((prev) => Math.max(1, prev + delta));
  };

  const handleApplyManualTmdb = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualTmdbInput.trim().replace(/\D+/g, '');
    if (!cleaned) return;
    setEnrichedMovie((prev) => ({ ...prev, tmdbId: cleaned }));
    setFrameKey((k) => k + 1);
  };

  const saved = isSaved(enrichedMovie.imdbId);
  const sourcesList = isAnime
    ? ANIME_STREAM_SOURCES
    : isTv
      ? TV_STREAM_SOURCES
      : MOVIE_STREAM_SOURCES;
  const activeSourceId = isAnime
    ? activeAnimeSource.id
    : isTv
      ? activeTvSource.id
      : activeMovieSource.id;
  const serverBlocksSandbox = isAnime
    ? Boolean(activeAnimeSource.requiresUnsandboxed)
    : isTv
      ? Boolean(activeTvSource.requiresUnsandboxed)
      : Boolean(activeMovieSource.requiresUnsandboxed);
  const useIframeSandbox =
    shieldMode === 'strict' || (shieldMode === 'smart' && !serverBlocksSandbox);
  const fallbackMovieSource =
    MOVIE_STREAM_SOURCES.find((s) => !s.requiresTmdb) || MOVIE_STREAM_SOURCES[1];
  const fallbackTvSource =
    TV_STREAM_SOURCES.find((s) => !s.requiresTmdb) || TV_STREAM_SOURCES[1];

  return (
    <div className="min-h-[calc(100vh-65px)] bg-[#070709] pb-16">
      {/* Top Action Strip */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-3 sm:pt-6 pb-3 sm:pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0 self-start min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] rounded-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to catalog
        </button>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap max-w-full">
          <button
            type="button"
            onClick={() => setFrameKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#111114] px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Reload player
          </button>

          <button
            type="button"
            onClick={handleCycleShieldMode}
            title="Cycle Popup Shield mode (Smart, Strict All, Off)"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 min-h-[40px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              shieldMode !== 'off'
                ? 'border-zinc-700 bg-zinc-100 text-zinc-950 hover:bg-white'
                : 'border-zinc-800 bg-[#111114] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            {shieldMode !== 'off' ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5" />
            )}
            {shieldMode === 'smart'
              ? 'Shield: Smart'
              : shieldMode === 'strict'
                ? 'Shield: Strict'
                : 'Shield: Off'}
          </button>

          <button
            type="button"
            onClick={() => setShowAdBlockerPanel((v) => !v)}
            aria-expanded={showAdBlockerPanel}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 min-h-[40px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showAdBlockerPanel
                ? 'border-[#E11D48] bg-[#E11D48]/15 text-white'
                : 'border-zinc-800 bg-[#111114] text-zinc-200 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            Ad Blocker
          </button>

          <button
            type="button"
            onClick={() => setShowDownloadPanel((v) => !v)}
            aria-expanded={showDownloadPanel}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 min-h-[40px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showDownloadPanel
                ? 'border-[#E11D48] bg-[#E11D48]/15 text-white'
                : 'border-zinc-800 bg-[#111114] text-zinc-200 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>

          {embedUrl && (
            <a
              href={embedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#111114] px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open stream directly
            </a>
          )}

          <button
            type="button"
            onClick={() => setTheaterWide((v) => !v)}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#111114] px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {theaterWide ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Standard width
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Theater width
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleSave(enrichedMovie)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 min-h-[40px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              saved
                ? 'border-[#E11D48] bg-[#E11D48] text-white'
                : 'border-zinc-800 bg-[#111114] text-zinc-200 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
            {saved ? 'In Watchlist' : 'Save to Watchlist'}
          </button>
        </div>
      </div>

      {/* Main Iframe Cinema Stage */}
      <section
        aria-label="Stream player"
        className={`mx-auto px-0 sm:px-8 transition-all duration-200 ${
          theaterWide ? 'max-w-[1440px]' : 'max-w-[1160px]'
        }`}
      >
        <div
          ref={playerBoxRef}
          className={
            playerFillActive
              ? 'fixed inset-0 z-[70] h-[100dvh] w-full bg-black overflow-hidden'
              : 'relative aspect-video w-full overflow-hidden rounded-none sm:rounded-xl border-y sm:border border-zinc-800 bg-black shadow-2xl'
          }
        >
          {embedUrl ? (
            <iframe
              ref={iframeRef}
              key={`${enrichedMovie.imdbId}-${
                isAnime
                  ? `al-e${episode}-${animeDub ? 'dub' : 'sub'}-${animeSourceId}`
                  : isTv
                    ? `s${season}e${episode}-${tvSourceId}`
                    : movieSourceId
              }-${useIframeSandbox ? 'shielded' : 'open'}-${frameKey}`}
              src={embedUrl}
              width="100%"
              height="100%"
              frameBorder="0"
              allowFullScreen
              allow="autoplay; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox={
                useIframeSandbox
                  ? 'allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads'
                  : undefined
              }
              onLoad={() => {
                if (!activeSourceId.startsWith('vidrift-')) return;
                iframeRef.current?.contentWindow?.postMessage(
                  { type: 'vidrift:get-state' },
                  VIDRIFT_ORIGIN
                );
                try {
                  const savedPos = Number(localStorage.getItem(progressStorageKey));
                  if (savedPos > 5) {
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'vidrift:resume', currentTime: savedPos },
                      VIDRIFT_ORIGIN
                    );
                  }
                } catch {
                  // Ignore storage read errors
                }
                const isFs =
                  playerFillActive ||
                  Boolean(
                    playerBoxRef.current && document.fullscreenElement === playerBoxRef.current
                  );
                iframeRef.current?.contentWindow?.postMessage(
                  { type: 'vidrift:fullscreen-state', on: isFs },
                  VIDRIFT_ORIGIN
                );
              }}
              title={`Stream ${enrichedMovie.title}`}
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center bg-[#0b0b0e]">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                {resolvingDetails
                  ? `Resolving TMDB ID for ${isTv ? activeTvSource.label : activeMovieSource.label}...`
                  : `TMDB ID required for ${isTv ? activeTvSource.label : activeMovieSource.label}`}
              </h2>
              <p className="mt-2 max-w-md text-xs sm:text-sm text-zinc-400">
                {resolvingDetails
                  ? 'Looking up the matching TMDB identifier from web metadata.'
                  : 'This title did not include a TMDB ID automatically. Switch to a backup server or enter the TMDB ID below.'}
              </p>
              {!resolvingDetails && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      isTv
                        ? setTvSourceId(fallbackTvSource.id)
                        : setMovieSourceId(fallbackMovieSource.id)
                    }
                    className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                  >
                    Switch to {isTv ? fallbackTvSource.label : fallbackMovieSource.label}
                  </button>
                  <form onSubmit={handleApplyManualTmdb} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={manualTmdbInput}
                      onChange={(e) => setManualTmdbInput(e.target.value)}
                      placeholder="Enter TMDB ID (e.g. 27205)"
                      className="rounded-lg border border-zinc-800 bg-[#111114] px-3 py-2 min-h-[40px] text-base sm:text-xs text-white placeholder:text-zinc-500 focus:border-[#E11D48] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:text-white transition-colors"
                    >
                      Load
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-0">
        {isNestedPreview && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#111114] px-4 py-3 text-xs text-zinc-300">
            <span>
              This preview pane runs inside a sandboxed host frame that external video embeds inherit. Open the app in its own browser tab to run the player unsandboxed.
            </span>
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-zinc-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open app in new tab
            </a>
          </div>
        )}

        {/* Source Switcher Strip */}
        <div className="mt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <span className="text-xs text-zinc-400 min-w-0 truncate">
            Active embed:{' '}
            <span className="font-mono text-zinc-300">
              {embedUrl || (resolvingDetails ? 'Resolving TMDB ID...' : 'Waiting for TMDB ID')}
            </span>
          </span>
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111114] border border-zinc-800/80 overflow-x-auto no-scrollbar max-w-full flex-1 lg:flex-initial">
              {sourcesList.map((source) => {
                const active = source.id === activeSourceId;
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() =>
                      isAnime
                        ? setAnimeSourceId(source.id)
                        : isTv
                          ? setTvSourceId(source.id)
                          : setMovieSourceId(source.id)
                    }
                    className={`rounded-md px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {source.label}
                  </button>
                );
              })}
            </div>
            {sourcesList.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  if (isTv) {
                    const idx = TV_STREAM_SOURCES.findIndex((s) => s.id === activeTvSource.id);
                    setTvSourceId(TV_STREAM_SOURCES[(idx + 1) % TV_STREAM_SOURCES.length].id);
                  } else {
                    const idx = MOVIE_STREAM_SOURCES.findIndex((s) => s.id === activeMovieSource.id);
                    setMovieSourceId(
                      MOVIE_STREAM_SOURCES[(idx + 1) % MOVIE_STREAM_SOURCES.length].id
                    );
                  }
                }}
                className="rounded-lg border border-zinc-800 bg-[#111114] px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Next server
              </button>
            )}
          </div>
        </div>

        {showDownloadPanel && (
          <div className="mt-4 rounded-xl border border-zinc-800/80 bg-[#111114] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Download {enrichedMovie.title}
                  {isTv
                    ? ` · S${displaySeason} E${displayEpisode}`
                    : isAnime
                      ? ` · Ep ${displayEpisode}`
                      : ''}
                </h2>
                <p className="mt-1 max-w-2xl text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Choose Streamrip for grouped MKV/MP4 download mirrors with resolution and size badges, or Vidrift to access its built-in file list.
                </p>
              </div>
              {streamripUrl && (
                <button
                  type="button"
                  onClick={() => setShowStreamripEmbed((v) => !v)}
                  className="rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {showStreamripEmbed ? 'Hide Streamrip preview' : 'Open Streamrip inline'}
                </button>
              )}
            </div>

            {streamripUrl || vidriftDownloadUrl ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-zinc-800/70 pt-4">
                {streamripUrl && (
                  <div className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#070709] p-4">
                    <div>
                      <p className="text-sm font-semibold text-white">Streamrip Mirrors</p>
                      <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                        Multi-source MKV &amp; MP4 download links with quality badges, file sizes, and episode picker.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={streamripUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 min-h-[40px] text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download on Streamrip
                      </a>
                    </div>
                  </div>
                )}

                {vidriftDownloadUrl && (
                  <div className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#070709] p-4">
                    <div>
                      <p className="text-sm font-semibold text-white">Vidrift Direct Files</p>
                      <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                        Also available inside Server 1 · Vidrift via the Download button beside Settings.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={vidriftDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#111114] px-4 py-2 min-h-[40px] text-xs font-semibold text-zinc-100 hover:border-zinc-500 hover:text-white transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Vidrift Download
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="border-t border-zinc-800/70 pt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  {resolvingDetails
                    ? 'Resolving TMDB ID for download links...'
                    : 'A TMDB ID is required for Streamrip and Vidrift download links.'}
                </p>
                {!resolvingDetails && (
                  <form onSubmit={handleApplyManualTmdb} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={manualTmdbInput}
                      onChange={(e) => setManualTmdbInput(e.target.value)}
                      placeholder="Enter TMDB ID (e.g. 27205)"
                      className="rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 min-h-[40px] text-base sm:text-xs text-white placeholder:text-zinc-500 focus:border-[#E11D48] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#E11D48] px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                    >
                      Apply
                    </button>
                  </form>
                )}
              </div>
            )}

            {showStreamripEmbed && streamripUrl && (
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-black">
                <iframe
                  src={streamripUrl}
                  title={`Streamrip download options for ${enrichedMovie.title}`}
                  className="w-full h-[540px] sm:h-[680px] border-0"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            )}
          </div>
        )}

        {escapedTabsCount > 0 && !popupNoticeDismissed && !useIframeSandbox && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#111114] px-4 py-3 text-xs text-zinc-300">
            <span>
              This server opened an external popup tab ({escapedTabsCount} detected). Switch to a zero-popup sandboxed server or enable DNS ad blocking so popups are blocked without triggering sandbox checks.
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isAnime && (
                <button
                  type="button"
                  onClick={() => {
                    if (isTv) setTvSourceId('multiembed-tv');
                    else setMovieSourceId('multiembed-movie');
                    setPopupNoticeDismissed(true);
                  }}
                  className="rounded-md bg-[#E11D48] px-3 py-1.5 min-h-[34px] text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap"
                >
                  Use Sandboxed Server 2
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowAdBlockerPanel(true);
                  setPopupNoticeDismissed(true);
                }}
                className="rounded-md border border-zinc-700 bg-[#070709] px-3 py-1.5 min-h-[34px] text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white transition-colors whitespace-nowrap"
              >
                Enable DNS Blocker
              </button>
              <button
                type="button"
                onClick={() => setPopupNoticeDismissed(true)}
                className="rounded-md px-2 py-1.5 text-zinc-400 hover:text-white transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {showAdBlockerPanel && (
          <div className="mt-4 rounded-xl border border-zinc-800/80 bg-[#111114] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Ad &amp; Popup Protection
                </h2>
                <p className="mt-1 max-w-2xl text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Smart Shield blocks iframe popups via browser sandbox on compatible servers (MultiEmbed, ApiPlayer) and automatically avoids sandbox checks on Vidrift, VidSrc, and 111Movies. For zero popups inside Vidrift and all unsandboxed servers, enable DNS-level blocking below.
                </p>
              </div>
              <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-[#070709] p-1 shrink-0">
                {(
                  [
                    { id: 'smart', label: 'Smart' },
                    { id: 'strict', label: 'Strict All' },
                    { id: 'off', label: 'Off' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleSetShieldMode(mode.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      shieldMode === mode.id
                        ? 'bg-[#E11D48] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-zinc-800/70 pt-4 text-xs">
              <div className="rounded-lg border border-zinc-800/80 bg-[#070709] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="font-semibold text-white">
                    Browser Secure DNS (Desktop &amp; Android)
                  </p>
                  <p className="text-zinc-400 leading-relaxed">
                    Blocks popup &amp; ad domains inside Vidrift with zero extensions. Paste in Browser Settings → Privacy &amp; Security → Use Secure DNS → Custom.
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="font-mono text-[11px] text-zinc-200 bg-[#111114] border border-zinc-800 rounded-md px-2.5 py-1.5 truncate">
                    {ADGUARD_DOH_URL}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyDns('doh')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#111114] px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white transition-colors whitespace-nowrap"
                  >
                    {copiedDns === 'doh' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied Secure DNS URL
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Browser DNS URL
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-[#070709] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="font-semibold text-white">Android System Private DNS</p>
                  <p className="text-zinc-400 leading-relaxed">
                    Go to Android Settings → Network &amp; Internet → Private DNS → Private DNS provider hostname, and paste:
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="font-mono text-[11px] text-zinc-200 bg-[#111114] border border-zinc-800 rounded-md px-2.5 py-1.5 truncate">
                    {ADGUARD_DOT_HOST}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyDns('dot')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#111114] px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white transition-colors whitespace-nowrap"
                  >
                    {copiedDns === 'dot' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied Hostname
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Private DNS Host
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-[#070709] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="font-semibold text-white">
                    iPhone, iPad &amp; Mac 1-Tap Blocker
                  </p>
                  <p className="text-zinc-400 leading-relaxed">
                    Install the AdGuard Encrypted DNS profile in Settings after downloading—blocks popup ads system-wide without sandbox errors.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] text-zinc-500">
                    Active status:{' '}
                    {useIframeSandbox
                      ? 'Iframe sandbox active'
                      : shieldMode === 'off'
                        ? 'Shield off'
                        : 'Unsandboxed for server compatibility'}
                    {blockedPopupsCount > 0 ? ` · ${blockedPopupsCount} blocked` : ''}
                  </p>
                  <a
                    href="/api/dns-profile.mobileconfig"
                    download="OpenMovies-AdGuard-DNS.mobileconfig"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#E11D48] px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download iOS / Mac DNS Profile
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TV Season & Episode Navigator OR Anime Episode Navigator */}
        {(isTv || isAnime) && (
          <div className="mt-8 rounded-xl border border-zinc-800/80 bg-[#111114] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  {isAnime
                    ? `Episode ${displayEpisode}${enrichedMovie.totalEpisodes ? ` of ${enrichedMovie.totalEpisodes}` : ''}`
                    : `Season ${displaySeason} · Episode ${displayEpisode}${currentEpisodeMeta ? ` — ${currentEpisodeMeta.title}` : ''}`}
                </h2>
                {!isAnime && currentEpisodeMeta?.overview && (
                  <p className="mt-1 text-xs sm:text-sm text-zinc-400 max-w-2xl">
                    {currentEpisodeMeta.overview}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isAnime && (
                  <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-[#070709] p-1">
                    <button
                      type="button"
                      onClick={() => setAnimeDub(false)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        !animeDub ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Sub
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnimeDub(true)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        animeDub ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Dub
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleStepEpisode(-1)}
                  disabled={(isAnime || displaySeason <= 1) && displayEpisode <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 min-h-[42px] text-xs font-medium text-zinc-200 hover:border-zinc-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev Ep
                </button>
                <button
                  type="button"
                  onClick={() => handleStepEpisode(1)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#E11D48] px-3.5 py-2 min-h-[42px] text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap"
                >
                  Next Ep
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Season Tabs (TV) + Manual Episode Jump */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/70 pt-4">
              {isTv ? (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-1">
                  {seasonsList.map((sNum) => (
                    <button
                      key={sNum}
                      type="button"
                      onClick={() => {
                        setSyncedEpisode(null);
                        setSeason(sNum);
                        const firstInSeason = (enrichedMovie.episodes || []).find(
                          (e) => e.season === sNum
                        );
                        setEpisode(firstInSeason ? firstInSeason.episode : 1);
                      }}
                      className={`rounded-lg px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        displaySeason === sNum
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'bg-[#070709] text-zinc-400 border border-zinc-800 hover:text-white'
                      }`}
                    >
                      Season {sNum}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-zinc-400">
                  Select an episode below or jump directly by episode number.
                </span>
              )}

              <div className="flex items-center gap-2 text-xs text-zinc-400">
                {isTv && (
                  <label className="flex items-center gap-1.5">
                    <span>S</span>
                    <input
                      type="number"
                      min={1}
                      value={displaySeason}
                      onChange={(e) => {
                        setSyncedEpisode(null);
                        setSeason(Math.max(1, Number(e.target.value) || 1));
                      }}
                      className="w-14 rounded-md border border-zinc-800 bg-[#070709] px-2 py-1.5 text-base sm:text-xs text-white tabular-nums focus:border-[#E11D48] focus:outline-none"
                    />
                  </label>
                )}
                <label className="flex items-center gap-1.5">
                  <span>{isAnime ? 'Episode' : 'E'}</span>
                  <input
                    type="number"
                    min={1}
                    value={displayEpisode}
                    onChange={(e) => {
                      setSyncedEpisode(null);
                      setEpisode(Math.max(1, Number(e.target.value) || 1));
                    }}
                    className="w-16 rounded-md border border-zinc-800 bg-[#070709] px-2 py-1.5 text-base sm:text-xs text-white tabular-nums focus:border-[#E11D48] focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* Episodes Grid */}
            {seasonEpisodes.length > 0 && (
              <div
                className={
                  isAnime
                    ? 'grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-[260px] overflow-y-auto pr-1'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[320px] overflow-y-auto pr-1'
                }
              >
                {seasonEpisodes.map((ep) => {
                  const isCurrent = isAnime
                    ? ep.episode === displayEpisode
                    : ep.season === displaySeason && ep.episode === displayEpisode;
                  return isAnime ? (
                    <button
                      key={`anime-ep-${ep.episode}`}
                      type="button"
                      onClick={() => {
                        setSyncedEpisode(null);
                        setEpisode(ep.episode);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-mono tabular-nums transition-colors ${
                        isCurrent
                          ? 'border-[#E11D48] bg-[#E11D48] text-white font-semibold'
                          : 'border-zinc-800/80 bg-[#070709] text-zinc-300 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      Ep {ep.episode}
                    </button>
                  ) : (
                    <button
                      key={`${ep.season}-${ep.episode}`}
                      type="button"
                      onClick={() => {
                        setSyncedEpisode(null);
                        setEpisode(ep.episode);
                      }}
                      className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors ${
                        isCurrent
                          ? 'border-[#E11D48] bg-[#E11D48]/15 text-white'
                          : 'border-zinc-800/80 bg-[#070709] text-zinc-300 hover:border-zinc-700 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                          E{String(ep.episode).padStart(2, '0')}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-[#FB7185]">Playing</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-medium truncate">{ep.title}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Film / Series / Anime Dossier */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 border-b border-zinc-800/80 pb-10">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 tabular-nums">
              {isAnime && <span>Anime</span>}
              {isTv && <span>TV Series</span>}
              {(isAnime || isTv) && enrichedMovie.year && <span aria-hidden="true">·</span>}
              {enrichedMovie.year && <span>{enrichedMovie.year}</span>}
              {enrichedMovie.runtime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{enrichedMovie.runtime}</span>
                </>
              )}
              {enrichedMovie.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{enrichedMovie.genres.join(', ')}</span>
                </>
              )}
              {enrichedMovie.rating && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {enrichedMovie.rating.toFixed(1)} {isAnime ? 'AniList' : 'IMDb'}
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              {enrichedMovie.title}
            </h1>

            {enrichedMovie.synopsis && (
              <p className="max-w-2xl text-[15px] leading-relaxed text-zinc-300">
                {enrichedMovie.synopsis}
              </p>
            )}
          </div>

          <dl className="lg:col-span-4 space-y-3 border-t lg:border-t-0 lg:border-l border-zinc-800/80 pt-5 lg:pt-0 lg:pl-8 text-sm">
            {enrichedMovie.director && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">
                  {isAnime ? 'Studio' : isTv ? 'Creator' : 'Director'}
                </dt>
                <dd className="text-zinc-200 text-right">{enrichedMovie.director}</dd>
              </div>
            )}
            {enrichedMovie.cast && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">{isAnime ? 'Romaji / Format' : 'Cast'}</dt>
                <dd className="text-zinc-200 text-right">{enrichedMovie.cast}</dd>
              </div>
            )}
            {enrichedMovie.languages && enrichedMovie.languages.length > 0 && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">Languages</dt>
                <dd className="text-zinc-200 text-right">{enrichedMovie.languages.join(', ')}</dd>
              </div>
            )}
            {enrichedMovie.regions && enrichedMovie.regions.length > 0 && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">Region</dt>
                <dd className="text-zinc-200 text-right">{enrichedMovie.regions.join(', ')}</dd>
              </div>
            )}
            {enrichedMovie.awards && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">Recognition</dt>
                <dd className="text-zinc-200 text-right">{enrichedMovie.awards}</dd>
              </div>
            )}
            {!isAnime && enrichedMovie.tmdbId && (
              <div className="flex justify-between gap-4 border-b border-zinc-800/60 pb-2.5">
                <dt className="text-zinc-500 shrink-0">TMDB ID</dt>
                <dd className="font-mono text-xs text-zinc-200">{enrichedMovie.tmdbId}</dd>
              </div>
            )}
            {(isAnime || /^tt\d+$/i.test(enrichedMovie.imdbId)) && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-500 shrink-0">{isAnime ? 'AniList ID' : 'IMDb ID'}</dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono text-xs text-zinc-200">{primaryIdToCopy}</span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    aria-label={isAnime ? 'Copy AniList ID' : 'Copy IMDb ID'}
                    className="inline-flex items-center justify-center rounded-md border border-zinc-800 p-1.5 text-zinc-400 hover:text-white hover:border-zinc-700 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Related */}
        <div className="mt-10">
          <h2 className="font-display text-xl font-semibold tracking-tight text-white mb-5">
            Recommended Next
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3.5 gap-y-6 sm:gap-5">
            {relatedItems.map((rel) => (
              <MoviePoster
                key={rel.imdbId}
                movie={rel}
                onPlay={onPlayMovie}
                isSaved={isSaved(rel.imdbId)}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </div>
        </div>
      </section>
    </div>
  );
};

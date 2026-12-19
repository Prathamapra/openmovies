import React, { useEffect, useState } from 'react';
import { Play, X } from 'lucide-react';
import { findCuratedAnime, findCuratedMovie } from '../data/movies';
import { Movie } from '../types/movie';

interface DirectStreamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayMovie: (movie: Movie, season?: number, episode?: number) => void;
}

const QUICK_EXAMPLES: Array<{
  id: string;
  label: string;
  mediaType: 'movie' | 'tv' | 'anime';
  season?: number;
  episode?: number;
}> = [
  { id: 'tt0133093', label: 'The Matrix (Movie)', mediaType: 'movie' },
  { id: 'tt3107288', label: 'The Flash S1E1 (TV)', mediaType: 'tv', season: 1, episode: 1 },
  { id: '16498', label: 'Attack on Titan Ep 1 (Anime)', mediaType: 'anime', episode: 1 },
];

export function extractImdbId(input: string): string | null {
  const match = input.trim().match(/tt\d{6,10}/i);
  return match ? match[0].toLowerCase() : null;
}

export function extractAnilistId(input: string): string | null {
  const urlMatch = input.trim().match(/anilist\.co\/anime\/(\d{1,10})/i);
  if (urlMatch) return urlMatch[1];
  const rawMatch = input.trim().match(/^(?:al-)?(\d{1,10})$/i);
  return rawMatch ? rawMatch[1] : null;
}

export function extractTmdbId(input: string): string | null {
  const urlMatch = input.trim().match(/themoviedb\.org\/(?:movie|tv)\/(\d{1,10})/i);
  if (urlMatch) return urlMatch[1];
  const rawMatch = input.trim().match(/^(?:tmdb[-:])?(\d{1,10})$/i);
  return rawMatch ? rawMatch[1] : null;
}

export const DirectStreamModal: React.FC<DirectStreamModalProps> = ({
  isOpen,
  onClose,
  onPlayMovie,
}) => {
  const [input, setInput] = useState('');
  const [mediaType, setMediaType] = useState<'movie' | 'tv' | 'anime'>('movie');
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setError('');
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const launchById = async (
    rawValue: string,
    overrideType?: 'movie' | 'tv' | 'anime',
    overrideSeason?: number,
    overrideEpisode?: number
  ) => {
    const targetType = overrideType || mediaType;
    const targetSeason = overrideSeason ?? season;
    const targetEpisode = overrideEpisode ?? episode;

    if (targetType === 'anime') {
      const anilistId = extractAnilistId(rawValue);
      if (!anilistId) {
        setError('Enter a numeric AniList ID (e.g. 16498) or paste an anilist.co/anime/... URL.');
        return;
      }

      setError('');
      const curatedAnime = findCuratedAnime(anilistId);
      if (curatedAnime) {
        onPlayMovie(curatedAnime, 1, targetEpisode);
        onClose();
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(`/api/anime/${encodeURIComponent(anilistId)}`);
        if (res.ok) {
          const data = (await res.json()) as { anime?: Movie | null };
          if (data.anime) {
            onPlayMovie({ ...data.anime, mediaType: 'anime', isLiveResult: true }, 1, targetEpisode);
            onClose();
            return;
          }
        }
      } catch {
        // Fallback to direct AniList stream
      } finally {
        setLoading(false);
      }

      onPlayMovie(
        {
          imdbId: `al-${anilistId}`,
          anilistId,
          mediaType: 'anime',
          title: `AniList Anime (${anilistId})`,
          year: null,
          genres: ['Anime'],
          cast: '',
          isLiveResult: true,
        },
        1,
        targetEpisode
      );
      onClose();
      return;
    }

    const imdbId = extractImdbId(rawValue);
    if (!imdbId) {
      const tmdbId = extractTmdbId(rawValue);
      if (tmdbId) {
        setError('');
        onPlayMovie(
          {
            imdbId: `tmdb-${tmdbId}`,
            tmdbId,
            mediaType: targetType,
            title: `TMDB ${targetType === 'tv' ? 'Series' : 'Movie'} (${tmdbId})`,
            year: null,
            genres: [targetType === 'tv' ? 'TV Series' : 'Direct Stream'],
            cast: '',
            isLiveResult: true,
          },
          targetSeason,
          targetEpisode
        );
        onClose();
        return;
      }
      setError('Enter an IMDb ID (tt1375666), TMDB ID (746036), or paste a title URL.');
      return;
    }

    setError('');
    const curated = findCuratedMovie(imdbId);
    if (curated) {
      onPlayMovie(
        { ...curated, mediaType: overrideType || curated.mediaType || targetType },
        targetSeason,
        targetEpisode
      );
      onClose();
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/imdb/${encodeURIComponent(imdbId)}?type=${targetType}`
      );
      if (res.ok) {
        const data = (await res.json()) as { movie?: Movie | null };
        if (data.movie) {
          onPlayMovie(
            {
              ...data.movie,
              mediaType: overrideType || data.movie.mediaType || targetType,
              genres:
                data.movie.genres && data.movie.genres.length > 0
                  ? data.movie.genres
                  : [targetType === 'tv' ? 'TV Series' : 'Feature Film'],
              isLiveResult: true,
            },
            targetSeason,
            targetEpisode
          );
          onClose();
          return;
        }
      }
    } catch {
      // Fallback to direct stream with ID only
    } finally {
      setLoading(false);
    }

    onPlayMovie(
      {
        imdbId,
        mediaType: targetType,
        title: `IMDb ${targetType === 'tv' ? 'Series' : 'Feature'} (${imdbId})`,
        year: null,
        genres: [targetType === 'tv' ? 'TV Series' : 'Direct Stream'],
        cast: '',
        isLiveResult: true,
      },
      targetSeason,
      targetEpisode
    );
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void launchById(input);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-stream-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 px-0 sm:px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-2xl sm:rounded-lg border border-[var(--om-border)] bg-[var(--om-surface)] p-5 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--om-border-strong)] mx-auto mb-4" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="direct-stream-title" className="font-display text-xl font-semibold text-[var(--om-text)]">
              Stream by ID
            </h2>
            <p className="mt-1 text-sm text-[var(--om-text-muted)]">
              Enter any IMDb ID (Movies &amp; TV) or AniList ID (Anime) to launch playback.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-lg p-2 text-[var(--om-text-muted)] hover:bg-[var(--om-surface-alt)] hover:text-[var(--om-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 sm:mt-6 space-y-4">
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--om-bg)] border border-[var(--om-border)] w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setMediaType('movie')}
              className={`rounded-md px-3.5 py-2 sm:py-1.5 text-xs font-medium transition-colors ${
                mediaType === 'movie' ? 'bg-[var(--om-accent)] text-white' : 'text-[#999999] hover:text-white'
              }`}
            >
              Movie
            </button>
            <button
              type="button"
              onClick={() => setMediaType('tv')}
              className={`rounded-md px-3.5 py-2 sm:py-1.5 text-xs font-medium transition-colors ${
                mediaType === 'tv' ? 'bg-[var(--om-accent)] text-white' : 'text-[#999999] hover:text-white'
              }`}
            >
              TV Show
            </button>
            <button
              type="button"
              onClick={() => setMediaType('anime')}
              className={`rounded-md px-3.5 py-2 sm:py-1.5 text-xs font-medium transition-colors ${
                mediaType === 'anime' ? 'bg-[var(--om-accent)] text-white' : 'text-[#999999] hover:text-white'
              }`}
            >
              Anime
            </button>
          </div>

          <div>
            <label htmlFor="imdb-id-input" className="block text-xs font-medium text-[var(--om-text-secondary)] mb-2">
              {mediaType === 'anime' ? 'AniList Anime ID or URL' : 'IMDb / TMDB Title ID or URL'}
            </label>
            <input
              id="imdb-id-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mediaType === 'anime'
                  ? '16498 or https://anilist.co/anime/16498/'
                  : mediaType === 'tv'
                    ? 'tt3107288 or TMDB ID 2004'
                    : 'tt1375666 or TMDB ID 746036'
              }
              autoFocus
              className="w-full rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-4 py-2.5 text-base sm:text-sm text-[var(--om-text)] placeholder:text-[var(--om-text-dim)] focus:border-[var(--om-accent)] focus:outline-none"
            />
            {error && <p className="mt-2 text-xs text-[#FF4D55]">{error}</p>}
          </div>

          {(mediaType === 'tv' || mediaType === 'anime') && (
            <div className={mediaType === 'tv' ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
              {mediaType === 'tv' && (
                <label className="block text-xs text-[var(--om-text-muted)]">
                  <span className="block mb-1.5 font-medium text-[var(--om-text-secondary)]">Season</span>
                  <input
                    type="number"
                    min={1}
                    value={season}
                    onChange={(e) => setSeason(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-2 text-base sm:text-sm text-[var(--om-text)] tabular-nums focus:border-[var(--om-accent)] focus:outline-none"
                  />
                </label>
              )}
              <label className="block text-xs text-[var(--om-text-muted)]">
                <span className="block mb-1.5 font-medium text-[var(--om-text-secondary)]">Episode</span>
                <input
                  type="number"
                  min={1}
                  value={episode}
                  onChange={(e) => setEpisode(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-2 text-base sm:text-sm text-[var(--om-text)] tabular-nums focus:border-[var(--om-accent)] focus:outline-none"
                />
              </label>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--om-border)] px-4 py-2.5 min-h-[44px] text-sm font-medium text-[var(--om-text-secondary)] hover:text-[var(--om-text)] hover:border-[var(--om-border-strong)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--om-accent)] px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[var(--om-accent-hover)] disabled:opacity-60 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {loading ? 'Loading...' : 'Start Stream'}
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-[var(--om-border)] pt-4">
          <p className="text-xs text-[var(--om-text-dim)] mb-2.5">Quick test titles</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => void launchById(ex.id, ex.mediaType, ex.season, ex.episode)}
                className="rounded-md border border-[var(--om-border)] bg-[var(--om-bg)] px-3 py-1.5 text-xs font-medium text-[var(--om-text-secondary)] hover:border-[var(--om-border-strong)] hover:text-[var(--om-text)] transition-colors"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

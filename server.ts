import express from 'express';
import { env } from 'cloudflare:workers';
import { fetchAnimeById, fetchAnimeCatalog } from './api/_anime';
import {
  fetchImdbSuggestions,
  fetchLiveCatalog,
  fetchMovieDetailsById,
  fetchRegionalCatalog,
} from './api/_imdb';

interface WorkerEnv {
  DB?: D1Database;
  PORT?: string;
  NODE_ENV?: string;
  DISABLE_HMR?: string;
}

const workerEnv = env as WorkerEnv;
const app = express();
app.use(express.json());

/**
 * Reads from Cloudflare D1 `feed_cache` if fresh; otherwise fetches live data,
 * saves it to D1, and falls back to stale D1 data if the upstream fetch fails or returns empty.
 */
async function withD1Cache<T>(
  cacheKey: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  isEmpty: (val: T) => boolean = (val) => Array.isArray(val) && val.length === 0
): Promise<{ data: T; cached: boolean; stale?: boolean }> {
  const db = workerEnv.DB;
  const now = Math.floor(Date.now() / 1000);
  let cachedRow: { payload: string; updated_at: number } | null = null;

  if (db) {
    try {
      cachedRow = await db
        .prepare('SELECT payload, updated_at FROM feed_cache WHERE cache_key = ?')
        .bind(cacheKey)
        .first<{ payload: string; updated_at: number }>();

      if (cachedRow && now - cachedRow.updated_at < ttlSeconds) {
        return { data: JSON.parse(cachedRow.payload) as T, cached: true };
      }
    } catch (err) {
      console.error('D1 read error:', err);
    }
  }

  try {
    const fresh = await fetcher();

    if (!isEmpty(fresh)) {
      if (db) {
        await db
          .prepare(
            `INSERT INTO feed_cache (cache_key, payload, updated_at)
             VALUES (?, ?, ?)
             ON CONFLICT(cache_key) DO UPDATE SET
               payload = excluded.payload,
               updated_at = excluded.updated_at`
          )
          .bind(cacheKey, JSON.stringify(fresh), now)
          .run()
          .catch((err) => console.error('D1 write error:', err));
      }
      return { data: fresh, cached: false };
    }
  } catch (err) {
    console.error(`Upstream fetch failed for ${cacheKey}:`, err);
  }

  // Fallback to stale D1 cache if upstream failed or returned empty
  if (cachedRow) {
    return { data: JSON.parse(cachedRow.payload) as T, cached: true, stale: true };
  }

  throw new Error(`No live or cached data available for ${cacheKey}`);
}

app.get('/api/health', async (_req, res) => {
  let d1Connected = false;
  if (workerEnv.DB) {
    try {
      await workerEnv.DB.prepare('SELECT 1').first();
      d1Connected = true;
    } catch {
      d1Connected = false;
    }
  }
  res.json({ ok: true, d1Connected });
});

app.get('/api/trending', async (req, res) => {
  const rawFeed = typeof req.query.feed === 'string' ? req.query.feed : 'trending';
  const feed =
    rawFeed === 'top_rated' || rawFeed === 'new_releases' ? rawFeed : 'trending';
  const mediaType = req.query.type === 'tv' ? 'tv' : 'movie';
  const cacheKey = `catalog:${feed}:${mediaType}`;

  try {
    const { data: movies, cached, stale } = await withD1Cache(
      cacheKey,
      21600,
      () => fetchLiveCatalog(feed, mediaType)
    );
    res.json({ movies, feed, mediaType, cached, stale: Boolean(stale) });
  } catch {
    res.json({ movies: [], feed, mediaType, degraded: true });
  }
});

app.get('/api/regional', async (req, res) => {
  const language = typeof req.query.language === 'string' ? req.query.language : '';
  const region = typeof req.query.region === 'string' ? req.query.region : '';
  const mediaType = req.query.type === 'tv' ? 'tv' : 'movie';
  const cacheKey = `regional:${language}:${region}:${mediaType}`;

  try {
    const { data: movies, cached, stale } = await withD1Cache(
      cacheKey,
      21600,
      () => fetchRegionalCatalog({ language, region, mediaType })
    );
    res.json({ movies, cached, stale: Boolean(stale) });
  } catch {
    res.json({ movies: [], degraded: true });
  }
});

app.get('/api/anime', async (req, res) => {
  const rawFeed = typeof req.query.feed === 'string' ? req.query.feed : 'trending';
  const feed =
    rawFeed === 'popular' || rawFeed === 'top_rated' || rawFeed === 'airing'
      ? rawFeed
      : 'trending';
  const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
  const query = typeof req.query.q === 'string' ? req.query.q : undefined;
  const cacheKey = `anime:${feed}:${genre || ''}:${query || ''}`;

  try {
    const { data: anime, cached, stale } = await withD1Cache(
      cacheKey,
      10800,
      () => fetchAnimeCatalog({ feed, genre, query })
    );
    res.json({ anime, feed, cached, stale: Boolean(stale) });
  } catch {
    res.json({ anime: [], feed, degraded: true });
  }
});

app.get('/api/anime/:id', async (req, res) => {
  const cleanId = (req.params.id || '').trim().replace(/^al-/i, '');
  if (!/^\d{1,10}$/.test(cleanId)) {
    res.status(400).json({ error: 'Invalid AniList ID format. Expected numeric ID.' });
    return;
  }

  try {
    const { data: anime } = await withD1Cache(
      `anime_detail:${cleanId}`,
      86400,
      () => fetchAnimeById(cleanId),
      (val) => !val
    );
    res.json({ anime });
  } catch {
    res.json({ anime: null });
  }
});

app.get('/api/search', async (req, res) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!rawQuery || rawQuery.length < 2) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = `search:${rawQuery.toLowerCase()}`;

  try {
    const { data: results } = await withD1Cache(
      cacheKey,
      3600,
      async () => {
        const [imdbResults, animeResults] = await Promise.all([
          fetchImdbSuggestions(rawQuery),
          fetchAnimeCatalog({ query: rawQuery, perPage: 10 }).catch(() => []),
        ]);
        return [...imdbResults, ...animeResults];
      }
    );
    res.json({ results });
  } catch {
    res.json({ results: [], degraded: true });
  }
});

app.get('/api/imdb/:id', async (req, res) => {
  const rawId = (req.params.id || '').trim().toLowerCase();
  const typeHint =
    req.query.type === 'tv' ? 'tv' : req.query.type === 'movie' ? 'movie' : undefined;
  if (!/^tt\d{6,10}$/.test(rawId)) {
    res.status(400).json({ error: 'Invalid IMDb ID format. Expected tt followed by digits.' });
    return;
  }

  try {
    const { data: movie } = await withD1Cache(
      `imdb_detail:${rawId}:${typeHint || 'any'}`,
      86400,
      () => fetchMovieDetailsById(rawId, typeHint),
      (val) => !val
    );
    res.json({ movie });
  } catch {
    res.json({ movie: null });
  }
});

export default app;

// Only start Vite dev middleware and bind a TCP port when running locally (not on Cloudflare Workers)
if (process.env.NODE_ENV !== 'production' && !workerEnv.DB) {
  (async () => {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    const port = Number(process.env.PORT) || 3000;
    app.listen(port, '0.0.0.0', () => {
      console.log(`Server listening on http://0.0.0.0:${port}`);
    });
  })();
}

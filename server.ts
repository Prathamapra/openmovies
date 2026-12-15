import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { fetchAnimeById, fetchAnimeCatalog } from './api/_anime';
import {
  fetchImdbSuggestions,
  fetchLiveCatalog,
  fetchMovieDetailsById,
  fetchRegionalCatalog,
} from './api/_imdb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/trending', async (req, res) => {
    const rawFeed = typeof req.query.feed === 'string' ? req.query.feed : 'trending';
    const feed =
      rawFeed === 'top_rated' || rawFeed === 'new_releases' ? rawFeed : 'trending';
    const mediaType = req.query.type === 'tv' ? 'tv' : 'movie';

    try {
      const movies = await fetchLiveCatalog(feed, mediaType);
      res.json({ movies, feed, mediaType });
    } catch {
      res.json({ movies: [], feed, mediaType, degraded: true });
    }
  });

  app.get('/api/regional', async (req, res) => {
    const language = typeof req.query.language === 'string' ? req.query.language : '';
    const region = typeof req.query.region === 'string' ? req.query.region : '';
    const mediaType = req.query.type === 'tv' ? 'tv' : 'movie';

    try {
      const movies = await fetchRegionalCatalog({ language, region, mediaType });
      res.json({ movies });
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

    try {
      const anime = await fetchAnimeCatalog({ feed, genre, query });
      res.json({ anime, feed });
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
      const anime = await fetchAnimeById(cleanId);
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

    try {
      const [imdbResults, animeResults] = await Promise.all([
        fetchImdbSuggestions(rawQuery),
        fetchAnimeCatalog({ query: rawQuery, perPage: 10 }).catch(() => []),
      ]);
      res.json({ results: [...imdbResults, ...animeResults] });
    } catch {
      res.json({ results: [], degraded: true });
    }
  });

  app.get('/api/imdb/:id', async (req, res) => {
    const rawId = (req.params.id || '').trim().toLowerCase();
    const typeHint = req.query.type === 'tv' ? 'tv' : req.query.type === 'movie' ? 'movie' : undefined;
    if (!/^tt\d{6,10}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid IMDb ID format. Expected tt followed by digits.' });
      return;
    }

    try {
      const movie = await fetchMovieDetailsById(rawId, typeHint);
      res.json({ movie });
    } catch {
      res.json({ movie: null });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();

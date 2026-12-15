import { fetchLiveCatalog } from './_imdb';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const feedParam = req.query?.feed;
  const typeParam = req.query?.type;
  const rawFeed = typeof feedParam === 'string' ? feedParam : 'trending';
  const feed =
    rawFeed === 'top_rated' || rawFeed === 'new_releases' ? rawFeed : 'trending';
  const mediaType = typeParam === 'tv' ? 'tv' : 'movie';

  try {
    const movies = await fetchLiveCatalog(feed, mediaType);
    res.status(200).json({ movies, feed, mediaType });
  } catch {
    res.status(200).json({ movies: [], feed, mediaType, degraded: true });
  }
}

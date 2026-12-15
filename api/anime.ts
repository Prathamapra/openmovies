import { fetchAnimeCatalog } from './_anime';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const rawFeed = typeof req.query?.feed === 'string' ? req.query.feed : 'trending';
  const feed =
    rawFeed === 'popular' || rawFeed === 'top_rated' || rawFeed === 'airing'
      ? rawFeed
      : 'trending';
  const genre = typeof req.query?.genre === 'string' ? req.query.genre : undefined;
  const query = typeof req.query?.q === 'string' ? req.query.q : undefined;

  try {
    const anime = await fetchAnimeCatalog({ feed, genre, query });
    res.status(200).json({ anime, feed });
  } catch {
    res.status(200).json({ anime: [], feed, degraded: true });
  }
}

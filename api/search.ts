import { fetchAnimeCatalog } from './_anime';
import { fetchImdbSuggestions } from './_imdb';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const qParam = req.query?.q;
  const rawQuery = typeof qParam === 'string' ? qParam.trim() : '';

  if (!rawQuery || rawQuery.length < 2) {
    res.status(200).json({ results: [] });
    return;
  }

  try {
    const [imdbResults, animeResults] = await Promise.all([
      fetchImdbSuggestions(rawQuery),
      fetchAnimeCatalog({ query: rawQuery, perPage: 10 }).catch(() => []),
    ]);
    res.status(200).json({ results: [...imdbResults, ...animeResults] });
  } catch {
    res.status(200).json({ results: [], degraded: true });
  }
}

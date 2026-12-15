import { fetchRegionalCatalog } from './_imdb';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const languageParam = req.query?.language;
  const regionParam = req.query?.region;
  const typeParam = req.query?.type;
  const language = typeof languageParam === 'string' ? languageParam : '';
  const region = typeof regionParam === 'string' ? regionParam : '';
  const mediaType = typeParam === 'tv' ? 'tv' : 'movie';

  try {
    const movies = await fetchRegionalCatalog({ language, region, mediaType });
    res.status(200).json({ movies });
  } catch {
    res.status(200).json({ movies: [], degraded: true });
  }
}

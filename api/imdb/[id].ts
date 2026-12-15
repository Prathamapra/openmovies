import { fetchMovieDetailsById } from '../_imdb';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const idParam = req.query?.id;
  const typeParam = req.query?.type;
  const rawId = typeof idParam === 'string' ? idParam.trim().toLowerCase() : '';
  const mediaTypeHint = typeParam === 'tv' ? 'tv' : typeParam === 'movie' ? 'movie' : undefined;

  if (!/^tt\d{6,10}$/.test(rawId)) {
    res.status(400).json({ error: 'Invalid IMDb ID format. Expected tt followed by digits.' });
    return;
  }

  try {
    const movie = await fetchMovieDetailsById(rawId, mediaTypeHint);
    res.status(200).json({ movie });
  } catch {
    res.status(200).json({ movie: null });
  }
}

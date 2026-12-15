import { fetchAnimeById } from '../_anime';

interface VercelRequest {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const idParam = req.query?.id;
  const rawId = typeof idParam === 'string' ? idParam.trim() : '';
  const cleanId = rawId.replace(/^al-/i, '');

  if (!/^\d{1,10}$/.test(cleanId)) {
    res.status(400).json({ error: 'Invalid AniList ID format. Expected numeric ID.' });
    return;
  }

  try {
    const anime = await fetchAnimeById(cleanId);
    res.status(200).json({ anime });
  } catch {
    res.status(200).json({ anime: null });
  }
}

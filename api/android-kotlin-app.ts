import { buildAndroidKotlinProjectZip } from './_kotlinApp';

interface VercelRequest {
  query?: { site?: string | string[] };
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: Uint8Array | Buffer) => void;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const rawSite = Array.isArray(req.query?.site) ? req.query?.site[0] : req.query?.site;
  const hostHeader = Array.isArray(req.headers?.host)
    ? req.headers?.host[0]
    : req.headers?.host;
  const inferredSite = hostHeader ? `https://${hostHeader}` : undefined;
  const zipBytes = buildAndroidKotlinProjectZip(rawSite || inferredSite);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="OpenMovies-Android-Kotlin.zip"'
  );
  res.status(200).send(Buffer.from(zipBytes));
}

import { buildAndroidKotlinZip } from './_androidKotlin';

interface VercelRequest {
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: Uint8Array | Buffer) => void;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const rawQueryUrl = Array.isArray(req.query?.url) ? req.query?.url[0] : req.query?.url;
  const hostHeader = Array.isArray(req.headers?.host)
    ? req.headers?.host[0]
    : req.headers?.host;
  const protoHeader = Array.isArray(req.headers?.['x-forwarded-proto'])
    ? req.headers?.['x-forwarded-proto'][0]
    : req.headers?.['x-forwarded-proto'];
  const inferredOrigin = hostHeader
    ? `${protoHeader || 'https'}://${hostHeader}`
    : undefined;

  const zipBytes = buildAndroidKotlinZip(rawQueryUrl || inferredOrigin);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="OpenMovies-Android-Kotlin.zip"'
  );
  res.status(200).send(Buffer.from(zipBytes));
}

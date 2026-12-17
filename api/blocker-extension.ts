import { buildBlockerExtensionZip } from './_blocker';

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: Uint8Array | Buffer) => void;
}

export default function handler(_req: unknown, res: VercelResponse) {
  const zipBytes = buildBlockerExtensionZip();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="OpenMovies-Popup-Blocker.zip"'
  );
  res.status(200).send(Buffer.from(zipBytes));
}

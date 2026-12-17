import { buildBlockerUserscript } from './_blocker';

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

export default function handler(_req: unknown, res: VercelResponse) {
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="openmovies-blocker.user.js"'
  );
  res.status(200).send(buildBlockerUserscript());
}

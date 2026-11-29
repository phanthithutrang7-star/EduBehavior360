import type { IncomingMessage, ServerResponse } from 'http';
import { apiApp } from '../server/app';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      const cleanPath = rewrittenPath.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else if (!parsed.pathname.startsWith('/api/')) {
      req.url = `/api${parsed.pathname.startsWith('/') ? '' : '/'}${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Keep original req.url if URL parsing fails
  }

  return apiApp(req as Parameters<typeof apiApp>[0], res as Parameters<typeof apiApp>[1]);
}

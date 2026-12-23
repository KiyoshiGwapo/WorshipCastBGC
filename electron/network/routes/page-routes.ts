import express, { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createLogger } from '../../utils/logger';

const log = createLogger('network-pages');

/**
 * Serves the two LAN pages plus their assets from the bundled `remote` folder.
 * The pages are plain HTML/CSS/JS: no build step, no CDN, works without internet.
 */
export function createPageRouter(webRoot: string): Router {
  const router = Router();

  const page = (fileName: string) => (_req: Request, res: Response) => {
    const filePath = path.join(webRoot, fileName);
    if (!fs.existsSync(filePath)) {
      log.error(`Missing LAN page: ${filePath}`);
      res.status(500).send('This page is missing from the application installation.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "connect-src 'self' ws: wss:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.sendFile(filePath);
  };

  router.get('/', page('index.html'));
  router.get('/stage', page('stage.html'));
  router.get('/remote', page('remote.html'));
  router.use(express.static(webRoot, { index: false, dotfiles: 'deny', fallthrough: true }));

  router.use((_req, res) => {
    res
      .status(404)
      .type('html')
      .send('<h1>Not found</h1><p>This page does not exist on WorshipCastBGC.</p>');
  });

  return router;
}

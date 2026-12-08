import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import type { LiveState } from '../../../shared/models';
import { createLogger } from '../../utils/logger';
import { normalizeClientId, type SessionStore } from '../security';
import type { LiveController } from '../websocket';

const log = createLogger('network-api');

export interface ApiRouteDependencies {
  live: LiveController;
  sessions: SessionStore;
  serverVersion: string;
  connectedClients: () => number;
}

const sessionSchema = z.object({
  pin: z.string().max(32).optional(),
});

/**
 * JSON endpoints used by the LAN pages. They are intentionally small: the pages get
 * the whole live state (which is only a few kilobytes) and one endpoint to trade a
 * PIN for a session token.
 */
export function createApiRouter(deps: ApiRouteDependencies): Router {
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  router.get('/status', (_req, res) => {
    res.json({
      name: 'WorshipCastBGC',
      version: deps.serverVersion,
      requiresPin: deps.sessions.requiresPin,
      clients: deps.connectedClients(),
    });
  });

  router.post('/session', (req: Request, res: Response) => {
    if (!isSameOrigin(req)) {
      res.status(403).json({ error: 'Requests must come from this server.' });
      return;
    }
    const parsed = sessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }

    const clientId = normalizeClientId(req.socket.remoteAddress ?? undefined);
    const result = deps.sessions.authenticate(parsed.data.pin, clientId);
    if (!result.ok) {
      log.warn(`PIN authentication failed for ${clientId}`);
      res.status(401).json({ error: result.message ?? 'Access denied.' });
      return;
    }
    res.json({ token: result.token });
  });

  router.get('/state', requireToken(deps.sessions), (_req, res) => {
    res.json({ state: deps.live.getState() satisfies LiveState });
  });

  // Anything else under /api is a 404 in JSON so the pages can show a clear message.
  router.use((_req, res) => {
    res.status(404).json({ error: 'Unknown endpoint.' });
  });

  return router;
}

function requireToken(sessions: SessionStore) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.header('authorization');
    const token = header?.toLowerCase().startsWith('bearer ')
      ? header.slice(7).trim()
      : typeof req.query.token === 'string'
        ? req.query.token
        : undefined;
    if (!sessions.validate(token)) {
      res.status(401).json({ error: 'A valid session is required.' });
      return;
    }
    next();
  };
}

/** Reject cross-origin form posts (a browser on another site cannot drive the service). */
function isSameOrigin(req: Request): boolean {
  const origin = req.header('origin');
  if (!origin) return true;
  const host = req.header('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

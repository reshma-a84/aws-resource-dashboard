import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { PublicConfig } from '../../shared/types.js';
import type { DashboardService } from './dashboard.js';
import { hostGuard, originGuard, readOnlyMethods, securityHeaders } from './security.js';

export interface AppOptions {
  dashboard: Pick<DashboardService, 'get'>;
  publicConfig: PublicConfig;
  port: number;
  /** Extra allowed browser ports, e.g. the Vite dev server. */
  devPorts?: number[];
  /** Built dashboard page to serve, if present. */
  webDistDir?: string;
}

export function createApp({ dashboard, publicConfig, port, devPorts = [], webDistDir }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);

  const ports = [port, ...devPorts];
  const hosts = ports.flatMap((p) => [`127.0.0.1:${p}`, `localhost:${p}`]);
  const origins = hosts.map((h) => `http://${h}`);

  app.use(hostGuard(hosts));
  app.use(originGuard(origins));
  app.use(readOnlyMethods);
  app.use(securityHeaders);

  const api = express.Router();
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  api.get('/config', (_req, res) => {
    res.json(publicConfig);
  });

  api.get('/dashboard', async (req, res, next) => {
    try {
      const force = req.query.refresh === '1';
      res.json(await dashboard.get(force));
    } catch (err) {
      next(err);
    }
  });

  api.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use('/api', api);

  if (webDistDir && existsSync(webDistDir)) {
    app.use(express.static(webDistDir, { index: 'index.html' }));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  }

  // Generic error handler: log locally, never send stack traces to the browser.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[api] unexpected error:', err);
    res.status(500).json({ error: 'Internal error' });
  });

  return app;
}

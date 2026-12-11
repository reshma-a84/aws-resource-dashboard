import { createApp } from './app.js';
import { config } from './config.js';
import { collectSnapshot, DashboardService } from './dashboard.js';
import { demoSnapshot } from './demo.js';

const demo = process.env.DASHBOARD_DEMO === '1';

const dashboard = new DashboardService(
  demo ? async () => demoSnapshot(config.regions) : () => collectSnapshot(config.regions),
  config.cacheTtlSeconds * 1000,
  config.minForcedRefreshSeconds * 1000,
);

const app = createApp({
  dashboard,
  port: config.port,
  devPorts: [5173],
  webDistDir: process.env.NODE_ENV === 'production' ? config.webDistDir : undefined,
  publicConfig: {
    profile: config.profile,
    regions: config.regions,
    refreshSeconds: config.refreshSeconds,
    cacheTtlSeconds: config.cacheTtlSeconds,
  },
});

// Bind to loopback only: the API is unreachable from other machines.
app.listen(config.port, config.host, () => {
  const where = process.env.NODE_ENV === 'production' ? 'Dashboard' : 'Local API';
  console.log(`[api] ${where} listening on http://${config.host}:${config.port}`);
  console.log(
    demo
      ? '[api] DEMO MODE: serving sample data, no AWS calls are made'
      : `[api] AWS profile "${config.profile}", regions: ${config.regions.join(', ')}`,
  );
});

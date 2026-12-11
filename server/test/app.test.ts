import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

function makeApp() {
  const dashboard = {
    get: vi.fn().mockResolvedValue({
      generatedAt: '2026-01-01T00:00:00.000Z',
      cached: false,
      regions: ['us-east-1'],
      account: { connected: true, profile: 'test' },
      services: [],
      quotas: [],
    }),
  };
  const app = createApp({
    dashboard,
    port: 4000,
    devPorts: [5173],
    publicConfig: { profile: 'test', regions: ['us-east-1'], refreshSeconds: 300, cacheTtlSeconds: 60 },
  });
  return { app, dashboard };
}

const LOCAL = '127.0.0.1:4000';

describe('local API security', () => {
  it('serves the dashboard to localhost', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/dashboard').set('Host', LOCAL);
    expect(res.status).toBe(200);
    expect(res.body.account.connected).toBe(true);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('passes refresh=1 through as a forced refresh', async () => {
    const { app, dashboard } = makeApp();
    await request(app).get('/api/dashboard?refresh=1').set('Host', LOCAL);
    expect(dashboard.get).toHaveBeenCalledWith(true);
  });

  it('rejects foreign Host headers (DNS rebinding)', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/dashboard').set('Host', 'evil.example.com:4000');
    expect(res.status).toBe(403);
  });

  it('rejects cross-origin requests', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/dashboard').set('Host', LOCAL).set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
  });

  it('allows the Vite dev server origin', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/health').set('Host', LOCAL).set('Origin', 'http://127.0.0.1:5173');
    expect(res.status).toBe(200);
  });

  it('only accepts read-only methods', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/dashboard').set('Host', LOCAL);
    expect(res.status).toBe(405);
  });

  it('sets a restrictive Content-Security-Policy', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/health').set('Host', LOCAL);
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-frame-options']).toBe('DENY');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from '../src/cache.js';
import { DashboardService } from '../src/dashboard.js';

describe('TtlCache', () => {
  it('serves cached values until they expire', async () => {
    let now = 0;
    const cache = new TtlCache<number>(() => now);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await cache.get('k', 1000, load)).toEqual({ value: 1, cached: false });
    expect(await cache.get('k', 1000, load)).toEqual({ value: 1, cached: true });
    now = 1001;
    expect(await cache.get('k', 1000, load)).toEqual({ value: 2, cached: false });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shares one load between concurrent callers', async () => {
    const cache = new TtlCache<number>();
    const load = vi.fn(() => new Promise<number>((r) => setTimeout(() => r(7), 10)));
    const [a, b] = await Promise.all([cache.get('k', 1000, load), cache.get('k', 1000, load)]);
    expect(a.value).toBe(7);
    expect(b.value).toBe(7);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache failures', async () => {
    const cache = new TtlCache<number>();
    const load = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(3);
    await expect(cache.get('k', 1000, load)).rejects.toThrow('boom');
    expect((await cache.get('k', 1000, load)).value).toBe(3);
  });
});

describe('DashboardService', () => {
  const snapshot = {
    generatedAt: 'now',
    regions: ['us-east-1'],
    account: { connected: true, profile: 'test' },
    services: [],
    quotas: [],
  };

  it('throttles forced refreshes', async () => {
    let now = 0;
    const load = vi.fn().mockResolvedValue(snapshot);
    const service = new DashboardService(load, 60_000, 10_000, () => now);

    await service.get();
    await service.get(true); // first forced refresh bypasses the cache
    await service.get(true); // too soon: served from cache
    expect(load).toHaveBeenCalledTimes(2);

    now = 10_000;
    const result = await service.get(true);
    expect(load).toHaveBeenCalledTimes(3);
    expect(result.cached).toBe(false);
  });
});

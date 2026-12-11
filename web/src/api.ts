import type { DashboardSnapshot, PublicConfig } from '../../shared/types';

/**
 * The page only ever talks to the local API on its own origin (/api).
 * It holds no AWS credentials and makes no AWS calls itself.
 */
async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`Local API returned ${res.status} for ${path}`);
  }
  return (await res.json()) as T;
}

export function fetchConfig(signal?: AbortSignal) {
  return getJson<PublicConfig>('/api/config', signal);
}

export function fetchDashboard(force: boolean, signal?: AbortSignal) {
  return getJson<DashboardSnapshot>(force ? '/api/dashboard?refresh=1' : '/api/dashboard', signal);
}

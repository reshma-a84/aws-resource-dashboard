import { useCallback, useEffect, useRef, useState } from 'react';
import type { DashboardSnapshot, PublicConfig } from '../../../shared/types';
import { fetchConfig, fetchDashboard } from '../api';

export interface DashboardState {
  config?: PublicConfig;
  snapshot?: DashboardSnapshot;
  loading: boolean;
  error?: string;
  refresh: () => void;
}

/**
 * Loads data from the local API, then reloads it every `refreshSeconds`
 * (5 minutes by default). `refresh()` forces a fresh collection from AWS.
 */
export function useDashboard(): DashboardState {
  const [config, setConfig] = useState<PublicConfig>();
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const controller = useRef<AbortController | null>(null);

  const load = useCallback(async (force: boolean) => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setLoading(true);
    try {
      setSnapshot(await fetchDashboard(force, ac.signal));
      setError(undefined);
    } catch (err) {
      if (!ac.signal.aborted) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (!ac.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig()
      .then(setConfig)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
    void load(false);
    return () => controller.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!config) return;
    const id = window.setInterval(() => void load(false), config.refreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [config, load]);

  return { config, snapshot, loading, error, refresh: () => void load(true) };
}

/** Re-renders every `ms` milliseconds (for "updated 2 min ago"). */
export function useNow(ms = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

import type { DashboardSnapshot, QuotaResult, ResourceItem, ServiceId, ServiceResult } from '../../shared/types';
import { SERVICE_IDS } from '../../shared/types';

export const ALL_REGIONS = 'all';

export interface ServiceSummary {
  service: ServiceId;
  total: number;
  active: number;
  inactive: number;
  other: number;
  /** Count per resource type, e.g. { VPC: 2, "Elastic IP": 4 }. */
  byType: Record<string, number>;
  metrics: Record<string, number>;
  errors: { region: string; code: string; message: string; accessDenied: boolean }[];
}

export interface DashboardView {
  items: ResourceItem[];
  services: ServiceSummary[];
  quotas: QuotaResult[];
  totals: { total: number; active: number; inactive: number; quotasAbove70: number };
}

function inRegion(region: string, selected: string) {
  return selected === ALL_REGIONS || region === selected;
}

/**
 * Builds everything the page shows for one region (or all regions) from a
 * snapshot. S3 is collected globally, so its buckets are filtered by each
 * bucket's own region.
 */
export function buildView(snapshot: DashboardSnapshot, selected: string): DashboardView {
  const results: ServiceResult[] = snapshot.services.filter(
    (s) => s.region === 'global' || inRegion(s.region, selected),
  );
  const items = results.flatMap((r) => r.items).filter((i) => inRegion(i.region, selected));

  const services = SERVICE_IDS.map((service): ServiceSummary => {
    const own = results.filter((r) => r.service === service);
    const ownItems = items.filter((i) => i.service === service);
    const byType: Record<string, number> = {};
    for (const item of ownItems) byType[item.type] = (byType[item.type] ?? 0) + 1;
    const metrics: Record<string, number> = {};
    for (const r of own) {
      for (const [k, v] of Object.entries(r.metrics)) metrics[k] = (metrics[k] ?? 0) + v;
    }
    return {
      service,
      total: ownItems.length,
      active: ownItems.filter((i) => i.status === 'active').length,
      inactive: ownItems.filter((i) => i.status === 'inactive').length,
      other: ownItems.filter((i) => i.status === 'other').length,
      byType,
      metrics,
      errors: own.filter((r) => !r.ok && r.error).map((r) => ({ region: r.region, ...r.error! })),
    };
  });

  const quotas = snapshot.quotas
    .filter((q) => q.region === 'global' || inRegion(q.region, selected))
    .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1));

  return {
    items,
    services,
    quotas,
    totals: {
      total: items.length,
      active: items.filter((i) => i.status === 'active').length,
      inactive: items.filter((i) => i.status === 'inactive').length,
      quotasAbove70: quotas.filter((q) => (q.percent ?? 0) >= 70).length,
    },
  };
}

export function timeAgo(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

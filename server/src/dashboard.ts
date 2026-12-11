import { GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import type { AccountInfo, DashboardSnapshot, ServiceResult } from '../../shared/types.js';
import { clientsFor } from './aws/clients.js';
import { maskAccountId, toCollectorError } from './aws/errors.js';
import { TtlCache } from './cache.js';
import { COLLECTORS } from './collectors/index.js';
import type { CollectorDefinition } from './collectors/types.js';
import { config } from './config.js';
import { collectQuotas } from './quotas.js';

/** Region used for global calls (STS identity, S3 ListBuckets, S3 quota). */
const GLOBAL_REGION = 'us-east-1';

export async function getAccountInfo(): Promise<AccountInfo> {
  try {
    const identity = await clientsFor(GLOBAL_REGION).sts.send(new GetCallerIdentityCommand({}));
    return {
      connected: true,
      profile: config.profile,
      accountMasked: maskAccountId(identity.Account),
      // Last ARN segment is the user, role or session name; never the account ID.
      principal: identity.Arn?.split(/[:/]/).slice(-2).join('/'),
    };
  } catch (err) {
    return { connected: false, profile: config.profile, error: toCollectorError(err) };
  }
}

async function runCollector(def: CollectorDefinition, region: string): Promise<ServiceResult> {
  const started = performance.now();
  try {
    const { items, metrics = {} } = await def.collect(clientsFor(region === 'global' ? GLOBAL_REGION : region));
    return { service: def.service, region, ok: true, items, metrics, durationMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      service: def.service,
      region,
      ok: false,
      error: toCollectorError(err),
      items: [],
      metrics: {},
      durationMs: Math.round(performance.now() - started),
    };
  }
}

/**
 * Collects every service in every configured region in parallel. A failure
 * in one service or region (for example a missing permission) is reported on
 * that card only and does not stop the rest.
 */
export async function collectSnapshot(regions: string[] = config.regions): Promise<Omit<DashboardSnapshot, 'cached'>> {
  const account = await getAccountInfo();
  if (!account.connected) {
    return { generatedAt: new Date().toISOString(), regions, account, services: [], quotas: [] };
  }

  const jobs = COLLECTORS.flatMap((def) =>
    def.global ? [runCollector(def, 'global')] : regions.map((region) => runCollector(def, region)),
  );
  const services = await Promise.all(jobs);
  const quotas = await collectQuotas(regions, services);

  return { generatedAt: new Date().toISOString(), regions, account, services, quotas };
}

export type SnapshotLoader = () => Promise<Omit<DashboardSnapshot, 'cached'>>;

/**
 * Serves dashboard snapshots from a short cache. A forced refresh (the
 * Refresh button) bypasses the cache, but at most once every few seconds.
 */
export class DashboardService {
  private readonly cache: TtlCache<Omit<DashboardSnapshot, 'cached'>>;
  private lastForcedAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly load: SnapshotLoader,
    private readonly ttlMs: number,
    private readonly minForcedMs: number,
    private readonly now: () => number = Date.now,
  ) {
    this.cache = new TtlCache(now);
  }

  async get(force = false): Promise<DashboardSnapshot> {
    let bypass = false;
    if (force && this.now() - this.lastForcedAt >= this.minForcedMs) {
      bypass = true;
      this.lastForcedAt = this.now();
    }
    const { value, cached } = await this.cache.get('snapshot', this.ttlMs, this.load, bypass);
    return { ...value, cached };
  }
}

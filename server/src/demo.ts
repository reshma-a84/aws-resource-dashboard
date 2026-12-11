import type { DashboardSnapshot, ResourceItem, ResourceStatus, ServiceId, ServiceResult } from '../../shared/types.js';
import { percentOf, QUOTAS, quotaLevel } from './quotas.js';

/**
 * Sample data for `npm run demo`: lets you try the dashboard, or show it in a
 * screen share, without an AWS account. Nothing here touches AWS.
 */

type Spec = [type: string, prefix: string, states: [string, ResourceStatus, number][]];

const SPECS: Partial<Record<ServiceId, Spec[]>> = {
  ec2: [['Instance', 'web-server', [['running', 'active', 9], ['stopped', 'inactive', 3]]]],
  ebs: [['Volume', 'vol', [['in-use', 'active', 10], ['available', 'inactive', 2]]]],
  vpc: [
    ['VPC', 'vpc', [['available', 'active', 2]]],
    ['Elastic IP', 'eip', [['attached', 'active', 3], ['unattached', 'inactive', 1]]],
  ],
  securityGroups: [['Security group', 'sg', [['in use', 'active', 8], ['unused', 'inactive', 3]]]],
  rds: [['DB instance', 'orders-db', [['available', 'active', 3], ['stopped', 'inactive', 1]]]],
  dynamodb: [['Table', 'sessions', [['ACTIVE', 'active', 4]]]],
  lambda: [['Function', 'resize-image', [['Active', 'active', 11], ['Inactive', 'inactive', 2]]]],
  apigateway: [['REST API', 'orders-api', [['deployed', 'active', 2]]], ['HTTP API', 'webhooks', [['deployed', 'active', 1]]]],
  ecs: [['Cluster', 'batch', [['ACTIVE', 'active', 1]]], ['Service', 'worker', [['ACTIVE', 'active', 2], ['ACTIVE', 'other', 1]]]],
  eks: [['Cluster', 'platform', [['ACTIVE', 'active', 1]]]],
  elb: [['Application LB', 'public-alb', [['active', 'active', 2]]], ['Network LB', 'internal-nlb', [['active', 'active', 1]]]],
};

const LIMITS: Record<string, number> = {
  vpcs: 5, eips: 5, securityGroups: 2500, onDemandVcpus: 20, lambdaConcurrency: 1000, rdsInstances: 5,
  dynamodbTables: 2500, ecsClusters: 10000, eksClusters: 100, albs: 50, nlbs: 50, s3Buckets: 100,
};

function regionItems(service: ServiceId, region: string, regionIndex: number, scale: number): ResourceItem[] {
  const items: ResourceItem[] = [];
  for (const [type, prefix, states] of SPECS[service] ?? []) {
    let n = 1;
    for (const [state, status, count] of states) {
      for (let i = 0; i < Math.max(status === 'active' ? 1 : 0, Math.round(count * scale)); i++, n++) {
        items.push({ service, type, id: `${prefix}-${regionIndex + 1}${String(n).padStart(3, '0')}`, name: `${prefix}-${n}`, region, state, status });
      }
    }
  }
  return items;
}

export function demoSnapshot(regions: string[]): Omit<DashboardSnapshot, 'cached'> {
  const services: ServiceResult[] = [];
  regions.forEach((region, idx) => {
    const scale = idx === 0 ? 1 : 0.5;
    for (const service of Object.keys(SPECS) as ServiceId[]) {
      const items = regionItems(service, region, idx, scale);
      const metrics: Record<string, number> = {};
      if (service === 'ec2') metrics.standardOnDemandVcpus = items.filter((i) => i.status === 'active').length * 2;
      if (service === 'lambda') metrics.peakConcurrentExecutions = idx === 0 ? 120 : 15;
      if (service === 'ecs') Object.assign(metrics, { runningTasks: 5, desiredTasks: 6 });
      services.push({ service, region, ok: true, items, metrics, durationMs: 0 });
    }
  });
  services.push({
    service: 's3',
    region: 'global',
    ok: true,
    metrics: {},
    durationMs: 0,
    items: regions.flatMap((region, idx) =>
      Array.from({ length: idx === 0 ? 7 : 3 }, (_, i): ResourceItem => ({
        service: 's3', type: 'Bucket', id: `demo-logs-${region}-${i + 1}`, name: `demo-logs-${region}-${i + 1}`, region, state: 'exists', status: 'active',
      })),
    ),
  });

  const quotas = QUOTAS.flatMap((def) =>
    (def.scope === 'global' ? ['global'] : regions).map((region) => {
      const used = def.usage(services.find((s) => s.service === def.service && s.region === region));
      const limit = LIMITS[def.id] ?? null;
      const percent = percentOf(used, limit);
      return {
        id: def.id, label: def.label, service: def.service, region, serviceCode: def.serviceCode, quotaCode: def.quotaCode,
        used, limit, percent, level: quotaLevel(percent), limitSource: 'default' as const,
      };
    }),
  );

  return {
    generatedAt: new Date().toISOString(),
    regions,
    account: { connected: true, profile: 'demo', accountMasked: '1234****9012', principal: 'assumed-role/DashboardReadOnly' },
    services,
    quotas,
  };
}

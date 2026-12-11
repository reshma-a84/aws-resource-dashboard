import {
  GetAWSDefaultServiceQuotaCommand,
  GetServiceQuotaCommand,
  NoSuchResourceException,
} from '@aws-sdk/client-service-quotas';
import type { QuotaLevel, QuotaResult, ServiceId, ServiceResult } from '../../shared/types.js';
import { clientsFor } from './aws/clients.js';
import { toCollectorError } from './aws/errors.js';
import { TtlCache } from './cache.js';
import { config } from './config.js';

export interface QuotaDefinition {
  id: string;
  label: string;
  service: ServiceId;
  /** Service Quotas service code and quota code (see `aws service-quotas list-service-quotas`). */
  serviceCode: string;
  quotaCode: string;
  /** "global" quotas are read once from us-east-1 (S3). */
  scope: 'region' | 'global';
  /** Computes current usage from the collected results, or null if unknown. */
  usage: (result: ServiceResult | undefined) => number | null;
}

const countType = (type?: string) => (result: ServiceResult | undefined) =>
  result?.ok ? result.items.filter((i) => type === undefined || i.type === type).length : null;

const metric = (name: string) => (result: ServiceResult | undefined) =>
  result?.ok && result.metrics[name] !== undefined ? (result.metrics[name] as number) : null;

/**
 * The quotas the dashboard tracks. Codes are AWS's own and can be checked with:
 *   aws service-quotas list-service-quotas --service-code <code>
 */
export const QUOTAS: QuotaDefinition[] = [
  { id: 'vpcs', label: 'VPCs per Region', service: 'vpc', serviceCode: 'vpc', quotaCode: 'L-F678F1CE', scope: 'region', usage: countType('VPC') },
  { id: 'eips', label: 'Elastic IPs', service: 'vpc', serviceCode: 'ec2', quotaCode: 'L-0263D0A3', scope: 'region', usage: countType('Elastic IP') },
  { id: 'securityGroups', label: 'VPC security groups per Region', service: 'securityGroups', serviceCode: 'vpc', quotaCode: 'L-E79EC296', scope: 'region', usage: countType() },
  { id: 'onDemandVcpus', label: 'Running On-Demand Standard vCPUs', service: 'ec2', serviceCode: 'ec2', quotaCode: 'L-1216C47A', scope: 'region', usage: metric('standardOnDemandVcpus') },
  { id: 'lambdaConcurrency', label: 'Lambda concurrent executions (1h peak)', service: 'lambda', serviceCode: 'lambda', quotaCode: 'L-B99A9384', scope: 'region', usage: metric('peakConcurrentExecutions') },
  { id: 'rdsInstances', label: 'RDS DB instances', service: 'rds', serviceCode: 'rds', quotaCode: 'L-7B6409FD', scope: 'region', usage: countType() },
  { id: 'dynamodbTables', label: 'DynamoDB tables', service: 'dynamodb', serviceCode: 'dynamodb', quotaCode: 'L-F98FE922', scope: 'region', usage: countType() },
  { id: 'ecsClusters', label: 'ECS clusters', service: 'ecs', serviceCode: 'ecs', quotaCode: 'L-21C621EB', scope: 'region', usage: countType('Cluster') },
  { id: 'eksClusters', label: 'EKS clusters', service: 'eks', serviceCode: 'eks', quotaCode: 'L-1194D53C', scope: 'region', usage: countType() },
  { id: 'albs', label: 'Application Load Balancers per Region', service: 'elb', serviceCode: 'elasticloadbalancing', quotaCode: 'L-53DA6B97', scope: 'region', usage: countType('Application LB') },
  { id: 'nlbs', label: 'Network Load Balancers per Region', service: 'elb', serviceCode: 'elasticloadbalancing', quotaCode: 'L-69A177A2', scope: 'region', usage: countType('Network LB') },
  { id: 's3Buckets', label: 'S3 general purpose buckets', service: 's3', serviceCode: 's3', quotaCode: 'L-DC2B2D3D', scope: 'global', usage: countType() },
];

/** Thresholds from the design: under 70% healthy, 70-89% watch, 90%+ near the limit. */
export function quotaLevel(percent: number | null): QuotaLevel {
  if (percent === null) return 'unknown';
  if (percent >= 90) return 'critical';
  if (percent >= 70) return 'watch';
  return 'ok';
}

export function percentOf(used: number | null, limit: number | null): number | null {
  if (used === null || limit === null || limit <= 0) return null;
  return Math.round((used / limit) * 1000) / 10;
}

interface Limit {
  value: number;
  source: 'applied' | 'default';
}

const limitCache = new TtlCache<Limit>();

/**
 * Reads the account's applied quota value. Some quotas have no applied value
 * until they are changed, in which case Service Quotas raises
 * NoSuchResourceException and the AWS default is used instead.
 */
async function fetchLimit(region: string, serviceCode: string, quotaCode: string): Promise<Limit> {
  const { serviceQuotas } = clientsFor(region);
  try {
    const { Quota } = await serviceQuotas.send(new GetServiceQuotaCommand({ ServiceCode: serviceCode, QuotaCode: quotaCode }));
    if (Quota?.Value !== undefined) return { value: Quota.Value, source: 'applied' };
  } catch (err) {
    if (!(err instanceof NoSuchResourceException)) throw err;
  }
  const { Quota } = await serviceQuotas.send(new GetAWSDefaultServiceQuotaCommand({ ServiceCode: serviceCode, QuotaCode: quotaCode }));
  if (Quota?.Value === undefined) throw new Error(`No value returned for ${serviceCode}/${quotaCode}`);
  return { value: Quota.Value, source: 'default' };
}

export async function collectQuotas(regions: string[], services: ServiceResult[]): Promise<QuotaResult[]> {
  const targets = QUOTAS.flatMap((def) =>
    def.scope === 'global' ? [{ def, region: 'global' }] : regions.map((region) => ({ def, region })),
  );

  return Promise.all(
    targets.map(async ({ def, region }): Promise<QuotaResult> => {
      const result = services.find((s) => s.service === def.service && s.region === region);
      const used = def.usage(result);
      const apiRegion = region === 'global' ? 'us-east-1' : region;
      const base = {
        id: def.id,
        label: def.label,
        service: def.service,
        region,
        serviceCode: def.serviceCode,
        quotaCode: def.quotaCode,
        used,
      };
      try {
        const { value: limit } = await limitCache.get(
          `${apiRegion}:${def.serviceCode}:${def.quotaCode}`,
          config.quotaCacheTtlSeconds * 1000,
          () => fetchLimit(apiRegion, def.serviceCode, def.quotaCode),
        );
        const percent = percentOf(used, limit.value);
        return { ...base, limit: limit.value, limitSource: limit.source, percent, level: quotaLevel(percent) };
      } catch (err) {
        return { ...base, limit: null, percent: null, level: 'unknown', error: toCollectorError(err) };
      }
    }),
  );
}

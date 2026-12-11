/**
 * Types shared by the local API (server/) and the dashboard page (web/).
 * Only type declarations live here, so nothing from this file ends up in
 * either runtime bundle.
 */

export const SERVICE_IDS = [
  'ec2',
  'ebs',
  'vpc',
  'securityGroups',
  's3',
  'rds',
  'dynamodb',
  'lambda',
  'apigateway',
  'ecs',
  'eks',
  'elb',
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

/** Normalised status used for charts and summary tiles. */
export type ResourceStatus = 'active' | 'inactive' | 'other';

export interface ResourceItem {
  service: ServiceId;
  /** Kind of resource within the service, e.g. "Instance" or "Elastic IP". */
  type: string;
  id: string;
  name?: string;
  region: string;
  /** Raw state as reported by AWS, e.g. "running" or "in-use". */
  state: string;
  status: ResourceStatus;
}

export interface CollectorError {
  /** AWS error name, e.g. "AccessDeniedException". */
  code: string;
  message: string;
  /** True when the error is a missing IAM permission. */
  accessDenied: boolean;
}

export interface ServiceResult {
  service: ServiceId;
  /** AWS region, or "global" for S3. */
  region: string;
  ok: boolean;
  error?: CollectorError;
  items: ResourceItem[];
  /** Extra numbers a service reports, e.g. ECS running vs desired tasks. */
  metrics: Record<string, number>;
  durationMs: number;
}

export type QuotaLevel = 'ok' | 'watch' | 'critical' | 'unknown';

export interface QuotaResult {
  id: string;
  label: string;
  service: ServiceId;
  region: string;
  serviceCode: string;
  quotaCode: string;
  used: number | null;
  limit: number | null;
  percent: number | null;
  level: QuotaLevel;
  /** "applied" = account value, "default" = AWS default (no override set). */
  limitSource?: 'applied' | 'default';
  error?: CollectorError;
}

export interface AccountInfo {
  connected: boolean;
  profile: string;
  /** Account ID with the middle digits hidden, e.g. "1234****9012". */
  accountMasked?: string;
  /** Role or user name taken from the caller ARN (no account ID). */
  principal?: string;
  error?: CollectorError;
}

export interface DashboardSnapshot {
  generatedAt: string;
  cached: boolean;
  regions: string[];
  account: AccountInfo;
  services: ServiceResult[];
  quotas: QuotaResult[];
}

export interface PublicConfig {
  profile: string;
  regions: string[];
  refreshSeconds: number;
  cacheTtlSeconds: number;
}

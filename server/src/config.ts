import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Configuration for the local API.
 *
 * Values come from environment variables, optionally loaded from a `.env`
 * file in the project root. Only non-secret settings belong here: AWS
 * credentials are always resolved by the AWS SDK from your AWS CLI setup.
 */

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const envFile = path.join(rootDir, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const REGION_PATTERN = /^[a-z]{2}(-gov)?-[a-z]+-\d$/;

export function parseRegions(raw: string | undefined): string[] {
  const regions = (raw ?? 'us-east-1')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  const invalid = regions.filter((r) => !REGION_PATTERN.test(r));
  if (invalid.length > 0) {
    throw new Error(`Invalid region name(s) in DASHBOARD_REGIONS: ${invalid.join(', ')}`);
  }
  return [...new Set(regions)];
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

export const config = {
  /** AWS CLI profile used for every AWS call. */
  profile: process.env.DASHBOARD_AWS_PROFILE ?? process.env.AWS_PROFILE ?? 'default',
  /** Regions the dashboard covers. S3 is global and collected once. */
  regions: parseRegions(process.env.DASHBOARD_REGIONS),
  /** The API only ever listens on the loopback interface. */
  host: '127.0.0.1',
  port: parsePositiveInt(process.env.DASHBOARD_API_PORT, 4000, 'DASHBOARD_API_PORT'),
  /** Resource data cache, so refreshes do not hammer AWS APIs. */
  cacheTtlSeconds: parsePositiveInt(process.env.DASHBOARD_CACHE_TTL_SECONDS, 60, 'DASHBOARD_CACHE_TTL_SECONDS'),
  /** Quota limits rarely change, so they are cached for longer. */
  quotaCacheTtlSeconds: 60 * 60,
  /** Minimum gap between forced (Refresh button) collections. */
  minForcedRefreshSeconds: 10,
  /** How often the page reloads data on its own. */
  refreshSeconds: 5 * 60,
  /** Where the built dashboard page lives (served by `npm start`). */
  webDistDir: path.join(rootDir, 'web', 'dist'),
} as const;

export type AppConfig = typeof config;

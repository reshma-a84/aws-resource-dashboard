import { describe, expect, it } from 'vitest';
import { percentOf, quotaLevel, QUOTAS } from '../src/quotas.js';
import type { ServiceResult } from '../../shared/types.js';

describe('quota thresholds', () => {
  it('maps percentages to the 70% / 90% levels from the design', () => {
    expect(quotaLevel(null)).toBe('unknown');
    expect(quotaLevel(12)).toBe('ok');
    expect(quotaLevel(69.9)).toBe('ok');
    expect(quotaLevel(70)).toBe('watch');
    expect(quotaLevel(89.9)).toBe('watch');
    expect(quotaLevel(90)).toBe('critical');
    expect(quotaLevel(120)).toBe('critical');
  });

  it('computes percentages to one decimal place', () => {
    expect(percentOf(37, 40)).toBe(92.5);
    expect(percentOf(2, 5)).toBe(40);
    expect(percentOf(null, 5)).toBeNull();
    expect(percentOf(3, 0)).toBeNull();
  });
});

describe('quota usage', () => {
  const vpcResult: ServiceResult = {
    service: 'vpc',
    region: 'us-east-1',
    ok: true,
    metrics: {},
    durationMs: 1,
    items: [
      { service: 'vpc', type: 'VPC', id: 'vpc-1', region: 'us-east-1', state: 'available', status: 'active' },
      { service: 'vpc', type: 'VPC', id: 'vpc-2', region: 'us-east-1', state: 'available', status: 'active' },
      { service: 'vpc', type: 'Elastic IP', id: 'eipalloc-1', region: 'us-east-1', state: 'unattached', status: 'inactive' },
    ],
  };

  it('counts only the matching resource type', () => {
    const vpcs = QUOTAS.find((q) => q.id === 'vpcs')!;
    const eips = QUOTAS.find((q) => q.id === 'eips')!;
    expect(vpcs.usage(vpcResult)).toBe(2);
    expect(eips.usage(vpcResult)).toBe(1);
  });

  it('reports unknown usage when the service could not be read', () => {
    const vpcs = QUOTAS.find((q) => q.id === 'vpcs')!;
    expect(vpcs.usage({ ...vpcResult, ok: false, items: [] })).toBeNull();
    expect(vpcs.usage(undefined)).toBeNull();
  });

  it('has unique quota ids', () => {
    const ids = QUOTAS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

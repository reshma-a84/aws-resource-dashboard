import { paginateDescribeInstances } from '@aws-sdk/client-ec2';
import type { ResourceItem, ResourceStatus } from '../../../shared/types.js';
import { nameTag } from '../util.js';
import type { Collector } from './types.js';

/**
 * Instance families counted by the "Running On-Demand Standard
 * (A, C, D, H, I, M, R, T, Z) instances" vCPU quota (L-1216C47A).
 */
const STANDARD_FAMILY = /^(a|c|d|h|i|m|r|t|z)/;

export function ec2Status(state: string | undefined): ResourceStatus {
  if (state === 'running') return 'active';
  if (state === 'stopped') return 'inactive';
  return 'other';
}

export const collectEc2: Collector = async ({ ec2, region }) => {
  const items: ResourceItem[] = [];
  let standardOnDemandVcpus = 0;

  for await (const page of paginateDescribeInstances({ client: ec2 }, {})) {
    for (const reservation of page.Reservations ?? []) {
      for (const instance of reservation.Instances ?? []) {
        const state = instance.State?.Name ?? 'unknown';
        // Terminated instances linger in the API for about an hour but no longer exist.
        if (state === 'terminated') continue;

        items.push({
          service: 'ec2',
          type: 'Instance',
          id: instance.InstanceId ?? 'unknown',
          name: nameTag(instance.Tags),
          region,
          state,
          status: ec2Status(state),
        });

        const isOnDemand = !instance.InstanceLifecycle; // spot/scheduled set this field
        if (state === 'running' && isOnDemand && STANDARD_FAMILY.test(instance.InstanceType ?? '')) {
          const cores = instance.CpuOptions?.CoreCount ?? 0;
          const threads = instance.CpuOptions?.ThreadsPerCore ?? 1;
          standardOnDemandVcpus += cores * threads;
        }
      }
    }
  }

  return { items, metrics: { standardOnDemandVcpus } };
};

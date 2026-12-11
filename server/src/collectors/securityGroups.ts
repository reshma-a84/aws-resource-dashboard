import { paginateDescribeNetworkInterfaces, paginateDescribeSecurityGroups } from '@aws-sdk/client-ec2';
import type { ResourceItem } from '../../../shared/types.js';
import type { Collector } from './types.js';

export const collectSecurityGroups: Collector = async ({ ec2, region }) => {
  // A security group is "in use" when at least one network interface references it.
  const inUse = new Set<string>();
  for await (const page of paginateDescribeNetworkInterfaces({ client: ec2 }, {})) {
    for (const eni of page.NetworkInterfaces ?? []) {
      for (const group of eni.Groups ?? []) {
        if (group.GroupId) inUse.add(group.GroupId);
      }
    }
  }

  const items: ResourceItem[] = [];
  for await (const page of paginateDescribeSecurityGroups({ client: ec2 }, {})) {
    for (const group of page.SecurityGroups ?? []) {
      const id = group.GroupId ?? 'unknown';
      const used = inUse.has(id);
      items.push({
        service: 'securityGroups',
        type: 'Security group',
        id,
        name: group.GroupName,
        region,
        state: used ? 'in use' : 'unused',
        status: used ? 'active' : 'inactive',
      });
    }
  }
  return { items };
};

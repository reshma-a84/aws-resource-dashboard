import { DescribeAddressesCommand, paginateDescribeVpcs } from '@aws-sdk/client-ec2';
import type { ResourceItem } from '../../../shared/types.js';
import { nameTag } from '../util.js';
import type { Collector } from './types.js';

export const collectVpc: Collector = async ({ ec2, region }) => {
  const items: ResourceItem[] = [];

  for await (const page of paginateDescribeVpcs({ client: ec2 }, {})) {
    for (const vpc of page.Vpcs ?? []) {
      const state = vpc.State ?? 'unknown';
      items.push({
        service: 'vpc',
        type: 'VPC',
        id: vpc.VpcId ?? 'unknown',
        name: nameTag(vpc.Tags) ?? (vpc.IsDefault ? 'default' : undefined),
        region,
        state,
        status: state === 'available' ? 'active' : 'other',
      });
    }
  }

  // DescribeAddresses is not paginated.
  const { Addresses = [] } = await ec2.send(new DescribeAddressesCommand({}));
  for (const address of Addresses) {
    const attached = Boolean(address.AssociationId);
    items.push({
      service: 'vpc',
      type: 'Elastic IP',
      id: address.AllocationId ?? address.PublicIp ?? 'unknown',
      name: nameTag(address.Tags) ?? address.PublicIp,
      region,
      state: attached ? 'attached' : 'unattached',
      // Unattached Elastic IPs are billed, so they are flagged as inactive.
      status: attached ? 'active' : 'inactive',
    });
  }

  return { items };
};

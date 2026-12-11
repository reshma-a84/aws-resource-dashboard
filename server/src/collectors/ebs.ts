import { paginateDescribeVolumes } from '@aws-sdk/client-ec2';
import type { ResourceItem } from '../../../shared/types.js';
import { nameTag } from '../util.js';
import type { Collector } from './types.js';

export const collectEbs: Collector = async ({ ec2, region }) => {
  const items: ResourceItem[] = [];
  for await (const page of paginateDescribeVolumes({ client: ec2 }, {})) {
    for (const volume of page.Volumes ?? []) {
      const state = volume.State ?? 'unknown';
      items.push({
        service: 'ebs',
        type: 'Volume',
        id: volume.VolumeId ?? 'unknown',
        name: nameTag(volume.Tags),
        region,
        state,
        // An "available" volume is not attached to anything and still costs money.
        status: state === 'in-use' ? 'active' : state === 'available' ? 'inactive' : 'other',
      });
    }
  }
  return { items };
};

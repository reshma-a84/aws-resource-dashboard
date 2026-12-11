import { paginateDescribeDBInstances } from '@aws-sdk/client-rds';
import type { ResourceItem } from '../../../shared/types.js';
import type { Collector } from './types.js';

export const collectRds: Collector = async ({ rds, region }) => {
  const items: ResourceItem[] = [];
  for await (const page of paginateDescribeDBInstances({ client: rds }, {})) {
    for (const db of page.DBInstances ?? []) {
      const state = db.DBInstanceStatus ?? 'unknown';
      items.push({
        service: 'rds',
        type: 'DB instance',
        id: db.DBInstanceIdentifier ?? 'unknown',
        name: db.Engine ? `${db.DBInstanceIdentifier} (${db.Engine})` : db.DBInstanceIdentifier,
        region,
        state,
        status: state === 'available' ? 'active' : state === 'stopped' ? 'inactive' : 'other',
      });
    }
  }
  return { items };
};

import { DescribeTableCommand, paginateListTables } from '@aws-sdk/client-dynamodb';
import type { ResourceItem } from '../../../shared/types.js';
import { mapLimit } from '../util.js';
import type { Collector } from './types.js';

export const collectDynamoDb: Collector = async ({ dynamodb, region }) => {
  const names: string[] = [];
  for await (const page of paginateListTables({ client: dynamodb }, {})) {
    names.push(...(page.TableNames ?? []));
  }

  const items = await mapLimit(names, 5, async (name): Promise<ResourceItem> => {
    const { Table } = await dynamodb.send(new DescribeTableCommand({ TableName: name }));
    const state = Table?.TableStatus ?? 'unknown';
    return {
      service: 'dynamodb',
      type: 'Table',
      id: name,
      name,
      region,
      state,
      status: state === 'ACTIVE' ? 'active' : state === 'ARCHIVED' || state === 'INACCESSIBLE_ENCRYPTION_CREDENTIALS' ? 'inactive' : 'other',
    };
  });
  return { items };
};

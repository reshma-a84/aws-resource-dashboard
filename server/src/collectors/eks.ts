import { DescribeClusterCommand, paginateListClusters } from '@aws-sdk/client-eks';
import type { ResourceItem } from '../../../shared/types.js';
import { mapLimit } from '../util.js';
import type { Collector } from './types.js';

export const collectEks: Collector = async ({ eks, region }) => {
  const names: string[] = [];
  for await (const page of paginateListClusters({ client: eks }, {})) {
    names.push(...(page.clusters ?? []));
  }
  const items = await mapLimit(names, 5, async (name): Promise<ResourceItem> => {
    const { cluster } = await eks.send(new DescribeClusterCommand({ name }));
    const state = cluster?.status ?? 'unknown';
    return {
      service: 'eks',
      type: 'Cluster',
      id: name,
      name: cluster?.version ? `${name} (k8s ${cluster.version})` : name,
      region,
      state,
      status: state === 'ACTIVE' ? 'active' : 'other',
    };
  });
  return { items };
};

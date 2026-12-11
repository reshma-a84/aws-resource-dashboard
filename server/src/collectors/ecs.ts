import {
  DescribeClustersCommand,
  DescribeServicesCommand,
  paginateListClusters,
  paginateListServices,
} from '@aws-sdk/client-ecs';
import type { ResourceItem, ResourceStatus } from '../../../shared/types.js';
import { chunk, mapLimit } from '../util.js';
import type { Collector } from './types.js';

export function ecsServiceStatus(running: number, desired: number): ResourceStatus {
  if (desired === 0) return 'inactive';
  return running >= desired ? 'active' : 'other';
}

export const collectEcs: Collector = async ({ ecs, region }) => {
  const clusterArns: string[] = [];
  for await (const page of paginateListClusters({ client: ecs }, {})) {
    clusterArns.push(...(page.clusterArns ?? []));
  }

  const items: ResourceItem[] = [];
  let runningTasks = 0;
  let desiredTasks = 0;

  for (const batch of chunk(clusterArns, 100)) {
    const { clusters = [] } = await ecs.send(new DescribeClustersCommand({ clusters: batch }));
    for (const cluster of clusters) {
      const state = cluster.status ?? 'unknown';
      items.push({
        service: 'ecs',
        type: 'Cluster',
        id: cluster.clusterName ?? 'unknown',
        name: cluster.clusterName,
        region,
        state,
        status: state === 'ACTIVE' ? 'active' : state === 'INACTIVE' ? 'inactive' : 'other',
      });
    }
  }

  const perCluster = await mapLimit(clusterArns, 3, async (clusterArn) => {
    const serviceArns: string[] = [];
    for await (const page of paginateListServices({ client: ecs }, { cluster: clusterArn })) {
      serviceArns.push(...(page.serviceArns ?? []));
    }
    const services = [];
    for (const batch of chunk(serviceArns, 10)) {
      const result = await ecs.send(new DescribeServicesCommand({ cluster: clusterArn, services: batch }));
      services.push(...(result.services ?? []));
    }
    return services;
  });

  for (const service of perCluster.flat()) {
    const running = service.runningCount ?? 0;
    const desired = service.desiredCount ?? 0;
    runningTasks += running;
    desiredTasks += desired;
    items.push({
      service: 'ecs',
      type: 'Service',
      id: service.serviceName ?? 'unknown',
      name: `${service.serviceName} (${running}/${desired} tasks)`,
      region,
      state: service.status ?? 'unknown',
      status: ecsServiceStatus(running, desired),
    });
  }

  return { items, metrics: { runningTasks, desiredTasks } };
};

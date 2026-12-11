import { paginateDescribeLoadBalancers } from '@aws-sdk/client-elastic-load-balancing-v2';
import type { ResourceItem } from '../../../shared/types.js';
import type { Collector } from './types.js';

const TYPE_LABEL: Record<string, string> = {
  application: 'Application LB',
  network: 'Network LB',
  gateway: 'Gateway LB',
};

export const collectElb: Collector = async ({ elbv2, region }) => {
  const items: ResourceItem[] = [];
  for await (const page of paginateDescribeLoadBalancers({ client: elbv2 }, {})) {
    for (const lb of page.LoadBalancers ?? []) {
      const state = lb.State?.Code ?? 'unknown';
      items.push({
        service: 'elb',
        type: TYPE_LABEL[lb.Type ?? ''] ?? 'Load balancer',
        id: lb.LoadBalancerName ?? 'unknown',
        name: lb.LoadBalancerName,
        region,
        state,
        status: state === 'active' ? 'active' : 'other',
      });
    }
  }
  return { items };
};

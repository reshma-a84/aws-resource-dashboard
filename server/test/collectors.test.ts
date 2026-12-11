import { DescribeInstancesCommand, EC2Client } from '@aws-sdk/client-ec2';
import { ECSClient } from '@aws-sdk/client-ecs';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RegionClients } from '../src/aws/clients.js';
import { collectEc2, ec2Status } from '../src/collectors/ec2.js';
import { ecsServiceStatus } from '../src/collectors/ecs.js';
import { lambdaStatus } from '../src/collectors/lambda.js';

const ec2Mock = mockClient(EC2Client);

function clients(): RegionClients {
  return { region: 'us-east-1', ec2: new EC2Client({ region: 'us-east-1' }), ecs: new ECSClient({}) } as unknown as RegionClients;
}

describe('EC2 collector', () => {
  beforeEach(() => ec2Mock.reset());

  it('normalises instances, skips terminated ones and sums standard On-Demand vCPUs', async () => {
    ec2Mock.on(DescribeInstancesCommand).resolves({
      Reservations: [
        {
          Instances: [
            { InstanceId: 'i-1', InstanceType: 'm5.large', State: { Name: 'running' }, CpuOptions: { CoreCount: 1, ThreadsPerCore: 2 }, Tags: [{ Key: 'Name', Value: 'web-1' }] },
            { InstanceId: 'i-2', InstanceType: 't3.micro', State: { Name: 'stopped' }, CpuOptions: { CoreCount: 1, ThreadsPerCore: 2 } },
            { InstanceId: 'i-3', InstanceType: 'c6g.xlarge', State: { Name: 'running' }, InstanceLifecycle: 'spot', CpuOptions: { CoreCount: 4, ThreadsPerCore: 1 } },
            { InstanceId: 'i-4', InstanceType: 'p4d.24xlarge', State: { Name: 'running' }, CpuOptions: { CoreCount: 48, ThreadsPerCore: 2 } },
            { InstanceId: 'i-5', InstanceType: 't3.micro', State: { Name: 'terminated' } },
          ],
        },
      ],
    });

    const { items, metrics } = await collectEc2(clients());
    expect(items.map((i) => i.id)).toEqual(['i-1', 'i-2', 'i-3', 'i-4']);
    expect(items[0]).toMatchObject({ name: 'web-1', status: 'active', region: 'us-east-1' });
    expect(items[1]).toMatchObject({ status: 'inactive' });
    // Only i-1 counts: i-2 is stopped, i-3 is Spot, i-4 is a P (accelerated) family.
    expect(metrics).toEqual({ standardOnDemandVcpus: 2 });
  });

  it('propagates AWS errors so the card can show them', async () => {
    ec2Mock.on(DescribeInstancesCommand).rejects(Object.assign(new Error('denied'), { name: 'UnauthorizedOperation' }));
    await expect(collectEc2(clients())).rejects.toThrow('denied');
  });
});

describe('status mapping', () => {
  it('maps EC2 states', () => {
    expect(ec2Status('running')).toBe('active');
    expect(ec2Status('stopped')).toBe('inactive');
    expect(ec2Status('pending')).toBe('other');
  });

  it('maps Lambda states', () => {
    expect(lambdaStatus('Active')).toBe('active');
    expect(lambdaStatus('Inactive')).toBe('inactive');
    expect(lambdaStatus('Failed')).toBe('other');
  });

  it('maps ECS services by running vs desired tasks', () => {
    expect(ecsServiceStatus(2, 2)).toBe('active');
    expect(ecsServiceStatus(1, 2)).toBe('other');
    expect(ecsServiceStatus(0, 0)).toBe('inactive');
  });
});

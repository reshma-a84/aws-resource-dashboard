import { GetMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import { GetFunctionConfigurationCommand, paginateListFunctions } from '@aws-sdk/client-lambda';
import type { ResourceItem, ResourceStatus } from '../../../shared/types.js';
import type { RegionClients } from '../aws/clients.js';
import { mapLimit } from '../util.js';
import type { Collector } from './types.js';

export function lambdaStatus(state: string | undefined): ResourceStatus {
  if (state === 'Active') return 'active';
  if (state === 'Inactive') return 'inactive';
  return 'other';
}

/**
 * Peak account-level concurrent executions over the last hour, from the
 * AWS/Lambda ConcurrentExecutions CloudWatch metric. Returns undefined when
 * the metric is unavailable so the Lambda card still works without it.
 */
async function peakConcurrency({ cloudwatch }: RegionClients): Promise<number | undefined> {
  try {
    const end = new Date();
    const start = new Date(end.getTime() - 60 * 60 * 1000);
    const result = await cloudwatch.send(
      new GetMetricDataCommand({
        StartTime: start,
        EndTime: end,
        MetricDataQueries: [
          {
            Id: 'concurrency',
            MetricStat: {
              Metric: { Namespace: 'AWS/Lambda', MetricName: 'ConcurrentExecutions' },
              Period: 300,
              Stat: 'Maximum',
            },
          },
        ],
      }),
    );
    const values = result.MetricDataResults?.[0]?.Values ?? [];
    return values.length > 0 ? Math.max(...values) : 0;
  } catch {
    return undefined;
  }
}

export const collectLambda: Collector = async (clients) => {
  const { lambda, region } = clients;
  const functions: { name: string; state?: string }[] = [];
  for await (const page of paginateListFunctions({ client: lambda }, {})) {
    for (const fn of page.Functions ?? []) {
      if (fn.FunctionName) functions.push({ name: fn.FunctionName, state: fn.State });
    }
  }

  // ListFunctions omits State, so fetch it per function with limited concurrency.
  const items = await mapLimit(functions, 5, async (fn): Promise<ResourceItem> => {
    let state = fn.state;
    if (!state) {
      const config = await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: fn.name }));
      state = config.State;
    }
    return {
      service: 'lambda',
      type: 'Function',
      id: fn.name,
      name: fn.name,
      region,
      state: state ?? 'unknown',
      status: lambdaStatus(state),
    };
  });

  const metrics: Record<string, number> = {};
  const peak = await peakConcurrency(clients);
  if (peak !== undefined) metrics.peakConcurrentExecutions = peak;
  return { items, metrics };
};

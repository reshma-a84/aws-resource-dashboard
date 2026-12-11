import { paginateGetRestApis } from '@aws-sdk/client-api-gateway';
import { GetApisCommand } from '@aws-sdk/client-apigatewayv2';
import type { ResourceItem } from '../../../shared/types.js';
import type { Collector } from './types.js';

/** REST APIs (v1) plus HTTP and WebSocket APIs (v2). */
export const collectApiGateway: Collector = async ({ apigateway, apigatewayv2, region }) => {
  const items: ResourceItem[] = [];

  for await (const page of paginateGetRestApis({ client: apigateway }, {})) {
    for (const api of page.items ?? []) {
      items.push({
        service: 'apigateway',
        type: 'REST API',
        id: api.id ?? 'unknown',
        name: api.name,
        region,
        state: 'deployed',
        status: 'active',
      });
    }
  }

  let NextToken: string | undefined;
  do {
    const page = await apigatewayv2.send(new GetApisCommand({ NextToken }));
    for (const api of page.Items ?? []) {
      items.push({
        service: 'apigateway',
        type: api.ProtocolType === 'WEBSOCKET' ? 'WebSocket API' : 'HTTP API',
        id: api.ApiId ?? 'unknown',
        name: api.Name,
        region,
        state: 'deployed',
        status: 'active',
      });
    }
    NextToken = page.NextToken;
  } while (NextToken);

  return { items };
};

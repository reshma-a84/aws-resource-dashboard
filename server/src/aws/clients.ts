import { APIGatewayClient } from '@aws-sdk/client-api-gateway';
import { ApiGatewayV2Client } from '@aws-sdk/client-apigatewayv2';
import { CloudWatchClient } from '@aws-sdk/client-cloudwatch';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EC2Client } from '@aws-sdk/client-ec2';
import { ECSClient } from '@aws-sdk/client-ecs';
import { EKSClient } from '@aws-sdk/client-eks';
import { ElasticLoadBalancingV2Client } from '@aws-sdk/client-elastic-load-balancing-v2';
import { LambdaClient } from '@aws-sdk/client-lambda';
import { RDSClient } from '@aws-sdk/client-rds';
import { S3Client } from '@aws-sdk/client-s3';
import { ServiceQuotasClient } from '@aws-sdk/client-service-quotas';
import { STSClient } from '@aws-sdk/client-sts';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { config } from '../config.js';

/**
 * One credential provider for the whole process. It resolves the configured
 * AWS CLI profile (static keys, SSO, assume-role and credential_process all
 * work) and caches/refreshes temporary credentials as needed. Credentials
 * never leave this process.
 */
const credentials = fromNodeProviderChain({ profile: config.profile });

function clientOptions(region: string) {
  return {
    region,
    credentials,
    maxAttempts: 5,
    retryMode: 'adaptive' as const,
  };
}

export interface RegionClients {
  region: string;
  apigateway: APIGatewayClient;
  apigatewayv2: ApiGatewayV2Client;
  cloudwatch: CloudWatchClient;
  dynamodb: DynamoDBClient;
  ec2: EC2Client;
  ecs: ECSClient;
  eks: EKSClient;
  elbv2: ElasticLoadBalancingV2Client;
  lambda: LambdaClient;
  rds: RDSClient;
  s3: S3Client;
  serviceQuotas: ServiceQuotasClient;
  sts: STSClient;
}

const cache = new Map<string, RegionClients>();

/** Returns (and memoises) the set of SDK clients for one region. */
export function clientsFor(region: string): RegionClients {
  let clients = cache.get(region);
  if (!clients) {
    const opts = clientOptions(region);
    clients = {
      region,
      apigateway: new APIGatewayClient(opts),
      apigatewayv2: new ApiGatewayV2Client(opts),
      cloudwatch: new CloudWatchClient(opts),
      dynamodb: new DynamoDBClient(opts),
      ec2: new EC2Client(opts),
      ecs: new ECSClient(opts),
      eks: new EKSClient(opts),
      elbv2: new ElasticLoadBalancingV2Client(opts),
      lambda: new LambdaClient(opts),
      rds: new RDSClient(opts),
      s3: new S3Client(opts),
      serviceQuotas: new ServiceQuotasClient(opts),
      sts: new STSClient(opts),
    };
    cache.set(region, clients);
  }
  return clients;
}

import { collectApiGateway } from './apigateway.js';
import { collectDynamoDb } from './dynamodb.js';
import { collectEbs } from './ebs.js';
import { collectEc2 } from './ec2.js';
import { collectEcs } from './ecs.js';
import { collectEks } from './eks.js';
import { collectElb } from './elb.js';
import { collectLambda } from './lambda.js';
import { collectRds } from './rds.js';
import { collectS3 } from './s3.js';
import { collectSecurityGroups } from './securityGroups.js';
import type { CollectorDefinition } from './types.js';
import { collectVpc } from './vpc.js';

/** Every service the dashboard tracks. Add a service by adding a line here. */
export const COLLECTORS: CollectorDefinition[] = [
  { service: 'ec2', collect: collectEc2 },
  { service: 'ebs', collect: collectEbs },
  { service: 'vpc', collect: collectVpc },
  { service: 'securityGroups', collect: collectSecurityGroups },
  { service: 's3', collect: collectS3, global: true },
  { service: 'rds', collect: collectRds },
  { service: 'dynamodb', collect: collectDynamoDb },
  { service: 'lambda', collect: collectLambda },
  { service: 'apigateway', collect: collectApiGateway },
  { service: 'ecs', collect: collectEcs },
  { service: 'eks', collect: collectEks },
  { service: 'elb', collect: collectElb },
];

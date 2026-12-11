import type { ServiceId } from '../../shared/types';

export const SERVICE_LABELS: Record<ServiceId, string> = {
  ec2: 'EC2',
  ebs: 'EBS',
  vpc: 'VPC',
  securityGroups: 'Security Groups',
  s3: 'S3',
  rds: 'RDS',
  dynamodb: 'DynamoDB',
  lambda: 'Lambda',
  apigateway: 'API Gateway',
  ecs: 'ECS',
  eks: 'EKS',
  elb: 'Load Balancers',
};

/** Short labels for chart axes. */
export const SERVICE_SHORT: Record<ServiceId, string> = {
  ...SERVICE_LABELS,
  securityGroups: 'SGs',
  apigateway: 'API GW',
  dynamodb: 'DDB',
  elb: 'ELB',
};

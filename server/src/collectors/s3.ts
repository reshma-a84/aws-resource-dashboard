import { ListBucketsCommand } from '@aws-sdk/client-s3';
import type { ResourceItem } from '../../../shared/types.js';
import type { Collector } from './types.js';

/**
 * S3 buckets are global: ListBuckets returns every bucket in the account,
 * each with its home region (BucketRegion), so this runs once, not per region.
 */
export const collectS3: Collector = async ({ s3 }) => {
  const items: ResourceItem[] = [];
  let ContinuationToken: string | undefined;
  do {
    const page = await s3.send(new ListBucketsCommand({ MaxBuckets: 1000, ContinuationToken }));
    for (const bucket of page.Buckets ?? []) {
      items.push({
        service: 's3',
        type: 'Bucket',
        id: bucket.Name ?? 'unknown',
        name: bucket.Name,
        region: bucket.BucketRegion ?? 'unknown',
        state: 'exists',
        status: 'active',
      });
    }
    ContinuationToken = page.ContinuationToken;
  } while (ContinuationToken);
  return { items };
};

import type { ResourceItem, ServiceId } from '../../../shared/types.js';
import type { RegionClients } from '../aws/clients.js';

export interface CollectorOutput {
  items: ResourceItem[];
  metrics?: Record<string, number>;
}

/**
 * A collector reads one service in one region using read-only calls
 * (Describe*, List*, Get*) and returns normalised items.
 */
export type Collector = (clients: RegionClients) => Promise<CollectorOutput>;

export interface CollectorDefinition {
  service: ServiceId;
  /** Global services (S3) are collected once rather than per region. */
  global?: boolean;
  collect: Collector;
}

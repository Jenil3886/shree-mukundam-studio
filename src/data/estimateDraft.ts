import type { Client } from './model';
import type { Estimate, Result } from './structuredEstimate';

export type EstimateSnapshot = {
  clientId: string;
  client: Omit<Client, 'id'>;
  estimate: Estimate;
  expectedRevision: number;
  sourceVersion?: number;
  submitId?: string;
};

export type EstimateDraft = EstimateSnapshot & {
  checkpointBase?: string | null;
  unsent?: boolean;
  request?: { digest: string; key: string };
};

export type EstimateRecovery = {
  revision: string | null;
  snapshot: EstimateSnapshot | null;
  completed?: Result;
};

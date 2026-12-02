import type { IntegrationSyncLog, SyncMode, SyncStatus } from "./schema";

export interface FinishSyncLogInput {
  status: Exclude<SyncStatus, "running">;
  recordsProcessed: number;
  recordsCreated: number;
  recordsUpdated: number;
  errorDetails: Record<string, unknown> | null;
  finishedAt?: string;
}

export interface IntegrationSyncLogRepository {
  findAll(provider?: string, limit?: number): Promise<IntegrationSyncLog[]>;
  findById(id: string): Promise<IntegrationSyncLog | null>;
  /**
   * Cleans stale `running` locks older than `staleMinutes` (`BR-5.2.4`) and
   * atomically acquires a new `running` lock (throws `SyncAlreadyRunningError` on conflict).
   */
  acquireRunningLock(params: {
    provider: string;
    syncMode: SyncMode;
    triggeredBy: string | null;
    staleMinutes?: number;
  }): Promise<IntegrationSyncLog>;
  finish(id: string, input: FinishSyncLogInput): Promise<IntegrationSyncLog>;
}

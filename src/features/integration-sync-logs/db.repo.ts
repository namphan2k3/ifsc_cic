import "server-only";
import type { IntegrationSyncLog, SyncMode } from "./schema";
import type {
  FinishSyncLogInput,
  IntegrationSyncLogRepository,
} from "./repository";

/**
 * Atomic partial unique index lock SQL (`BR-5.2.4`) ready for PostgreSQL Migration 0004:
 * CREATE UNIQUE INDEX IF NOT EXISTS uq_running_sync_job
 *   ON cic_license.integration_sync_logs (provider) WHERE status = 'running';
 */
export const CLEAN_STALE_RUNNING_SYNC_SQL = `
  UPDATE cic_license.integration_sync_logs
  SET status = 'failed',
      error_details = '{"reason":"STALE_LOCK_TIMEOUT"}'::jsonb,
      finished_at = NOW()
  WHERE provider = $1
    AND status = 'running'
    AND started_at < NOW() - INTERVAL '15 minutes'
`;

export class DbIntegrationSyncLogRepository
  implements IntegrationSyncLogRepository
{
  async findAll(_provider?: string, _limit?: number): Promise<IntegrationSyncLog[]> {
    throw new Error(
      "[DbIntegrationSyncLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.integration_sync_logs (Mốc 5.4B).",
    );
  }

  async findById(_id: string): Promise<IntegrationSyncLog | null> {
    throw new Error(
      "[DbIntegrationSyncLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.integration_sync_logs (Mốc 5.4B).",
    );
  }

  async acquireRunningLock(_params: {
    provider: string;
    syncMode: SyncMode;
    triggeredBy: string | null;
    staleMinutes?: number;
  }): Promise<IntegrationSyncLog> {
    throw new Error(
      "[DbIntegrationSyncLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.integration_sync_logs (Mốc 5.4B).",
    );
  }

  async finish(_id: string, _input: FinishSyncLogInput): Promise<IntegrationSyncLog> {
    throw new Error(
      "[DbIntegrationSyncLogRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.integration_sync_logs (Mốc 5.4B).",
    );
  }
}

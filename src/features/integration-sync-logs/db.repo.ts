import "server-only";
import { dbExec, dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import {
  IntegrationSyncLogSchema,
  SyncAlreadyRunningError,
  type IntegrationSyncLog,
  type SyncMode,
} from "./schema";
import type {
  FinishSyncLogInput,
  IntegrationSyncLogRepository,
} from "./repository";

interface IntegrationSyncLogDbRow {
  id: string;
  provider: string;
  sync_mode: string;
  status: string;
  records_processed: number;
  records_created: number;
  records_updated: number;
  error_details: Record<string, unknown> | null;
  triggered_by: string | null;
  started_at: Date | string;
  finished_at: Date | string | null;
}

const DEFAULT_STALE_MINUTES = 15;

export const CLEAN_STALE_RUNNING_SYNC_SQL = `
  UPDATE cic_license.integration_sync_logs
  SET status = 'failed',
      error_details = '{"reason":"STALE_LOCK_TIMEOUT","message":"Phiên chạy trước vượt quá thời gian chờ và đã được tự động đóng."}'::jsonb,
      finished_at = NOW()
  WHERE provider = $1
    AND status = 'running'
    AND started_at < NOW() - ($2::int * INTERVAL '1 minute')
`;

function toIsoOrNull(val: Date | string | null): string | null {
  if (val === null) return null;
  return val instanceof Date ? val.toISOString() : val;
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function toIntegrationSyncLog(row: IntegrationSyncLogDbRow): IntegrationSyncLog {
  return IntegrationSyncLogSchema.parse({
    id: row.id,
    provider: row.provider,
    syncMode: row.sync_mode,
    status: row.status,
    recordsProcessed: row.records_processed,
    recordsCreated: row.records_created,
    recordsUpdated: row.records_updated,
    errorDetails: row.error_details,
    triggeredBy: row.triggered_by,
    startedAt:
      row.started_at instanceof Date ? row.started_at.toISOString() : row.started_at,
    finishedAt: toIsoOrNull(row.finished_at),
  });
}

export class DbIntegrationSyncLogRepository
  implements IntegrationSyncLogRepository
{
  async findAll(provider?: string, limit = 50): Promise<IntegrationSyncLog[]> {
    const res = provider
      ? await dbQuery<IntegrationSyncLogDbRow>(
          `SELECT *
           FROM cic_license.integration_sync_logs
           WHERE provider = $1
           ORDER BY started_at DESC
           LIMIT $2`,
          [provider, limit],
        )
      : await dbQuery<IntegrationSyncLogDbRow>(
          `SELECT *
           FROM cic_license.integration_sync_logs
           ORDER BY started_at DESC
           LIMIT $1`,
          [limit],
        );
    return res.rows.map(toIntegrationSyncLog);
  }

  async findById(id: string): Promise<IntegrationSyncLog | null> {
    const row = await dbQueryOne<IntegrationSyncLogDbRow>(
      "SELECT * FROM cic_license.integration_sync_logs WHERE id = $1",
      [id],
    );
    return row ? toIntegrationSyncLog(row) : null;
  }

  async acquireRunningLock(params: {
    provider: string;
    syncMode: SyncMode;
    triggeredBy: string | null;
    staleMinutes?: number;
  }): Promise<IntegrationSyncLog> {
    return withDbTransaction(async () => {
      const staleMinutes = params.staleMinutes ?? DEFAULT_STALE_MINUTES;
      await dbExec(CLEAN_STALE_RUNNING_SYNC_SQL, [params.provider, staleMinutes]);

      try {
        const row = await dbQueryOne<IntegrationSyncLogDbRow>(
          `INSERT INTO cic_license.integration_sync_logs
            (provider, sync_mode, status, records_processed, records_created, records_updated,
             error_details, triggered_by, started_at, finished_at)
           VALUES ($1, $2, 'running', 0, 0, 0, NULL, $3, NOW(), NULL)
           RETURNING *`,
          [params.provider, params.syncMode, params.triggeredBy],
        );
        if (!row) {
          throw new Error("Không thể khởi tạo phiên đồng bộ mới.");
        }
        return toIntegrationSyncLog(row);
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          throw new SyncAlreadyRunningError(params.provider);
        }
        throw err;
      }
    });
  }

  async finish(
    id: string,
    input: FinishSyncLogInput,
  ): Promise<IntegrationSyncLog> {
    const row = await dbQueryOne<IntegrationSyncLogDbRow>(
      `UPDATE cic_license.integration_sync_logs
       SET status = $1,
           records_processed = $2,
           records_created = $3,
           records_updated = $4,
           error_details = $5::jsonb,
           finished_at = COALESCE($6::timestamptz, NOW())
       WHERE id = $7
       RETURNING *`,
      [
        input.status,
        input.recordsProcessed,
        input.recordsCreated,
        input.recordsUpdated,
        input.errorDetails ? JSON.stringify(input.errorDetails) : null,
        input.finishedAt ?? null,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy phiên đồng bộ để cập nhật kết quả.");
    }
    return toIntegrationSyncLog(row);
  }
}

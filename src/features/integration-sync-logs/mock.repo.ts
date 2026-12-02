import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/integration-sync-logs.json";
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

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_INTEGRATION_SYNC_LOGS__";
const DEFAULT_STALE_MINUTES = 15;

function loadStore(): IntegrationSyncLog[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = (seedData as unknown[]).map((row) =>
      IntegrationSyncLogSchema.parse(row),
    );
  }
  return g[GLOBAL_STORE_KEY] as IntegrationSyncLog[];
}

export function resetMockIntegrationSyncLogsStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = (seedData as unknown[]).map((row) =>
    IntegrationSyncLogSchema.parse(row),
  );
}

export class MockIntegrationSyncLogRepository
  implements IntegrationSyncLogRepository
{
  async findAll(provider?: string, limit = 50): Promise<IntegrationSyncLog[]> {
    return loadStore()
      .filter((row) => (!provider ? true : row.provider === provider))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  }

  async findById(id: string): Promise<IntegrationSyncLog | null> {
    const found = loadStore().find((row) => row.id === id);
    return found ? structuredClone(found) : null;
  }

  async acquireRunningLock(params: {
    provider: string;
    syncMode: SyncMode;
    triggeredBy: string | null;
    staleMinutes?: number;
  }): Promise<IntegrationSyncLog> {
    const store = loadStore();
    const now = Date.now();
    const staleThresholdMs =
      (params.staleMinutes ?? DEFAULT_STALE_MINUTES) * 60 * 1000;

    // BR-5.2.4: Auto-clean stale crashed locks older than 15 minutes
    for (let i = 0; i < store.length; i += 1) {
      const row = store[i];
      if (!row || row.provider !== params.provider || row.status !== "running") {
        continue;
      }
      const startedMs = new Date(row.startedAt).getTime();
      if (!Number.isNaN(startedMs) && now - startedMs > staleThresholdMs) {
        store[i] = {
          ...row,
          status: "failed",
          errorDetails: {
            reason: "STALE_LOCK_TIMEOUT",
            message: "Phiên chạy trước vượt quá 15 phút không phản hồi và đã được tự động đóng.",
          },
          finishedAt: new Date(now).toISOString(),
        };
      } else {
        throw new SyncAlreadyRunningError(params.provider);
      }
    }

    const created = IntegrationSyncLogSchema.parse({
      id: randomUUID(),
      provider: params.provider,
      syncMode: params.syncMode,
      status: "running",
      recordsProcessed: 0,
      recordsCreated: 0,
      recordsUpdated: 0,
      errorDetails: null,
      triggeredBy: params.triggeredBy,
      startedAt: new Date(now).toISOString(),
      finishedAt: null,
    });
    store.push(created);
    return structuredClone(created);
  }

  async finish(
    id: string,
    input: FinishSyncLogInput,
  ): Promise<IntegrationSyncLog> {
    const store = loadStore();
    const idx = store.findIndex((row) => row.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy phiên đồng bộ để cập nhật kết quả.");
    }
    const updated = IntegrationSyncLogSchema.parse({
      ...existing,
      status: input.status,
      recordsProcessed: input.recordsProcessed,
      recordsCreated: input.recordsCreated,
      recordsUpdated: input.recordsUpdated,
      errorDetails: input.errorDetails,
      finishedAt: input.finishedAt ?? new Date().toISOString(),
    });
    store[idx] = updated;
    return structuredClone(updated);
  }
}

import "server-only";
import { createVendorOpenApiAdapter } from "@/lib/integrations/vendor-api";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import {
  getIntegrationSyncLogRepository,
  getKeyCheckLogRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import type { LicenseKey } from "@/features/license-keys/schema";
import type { IntegrationSyncLog, SyncMode } from "./schema";

export const VENDOR_MULTI_SYNC_PROVIDER = "vendor_multi_sync";

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  const safeLimit = Math.max(1, Math.min(limit, items.length || 1));
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      if (item !== undefined) {
        await worker(item);
      }
    }
  }

  await Promise.all(Array.from({ length: safeLimit }, () => runWorker()));
}

async function executeVendorSyncInsideLock(
  syncLogId: string,
  triggeredBy: string,
): Promise<IntegrationSyncLog> {
  const syncRepo = getIntegrationSyncLogRepository();
  const keyRepo = getLicenseKeyRepository();
  const productRepo = getProductRepository();
  const checkLogRepo = getKeyCheckLogRepository();

  let recordsProcessed = 0;
  let recordsUpdated = 0;
  let vendorApiChecked = 0;
  let vendorApiFailed = 0;
  let smartDiffSkippedLogs = 0;
  let fixedMonthsSynced = 0;
  const errors: Array<{ keyCode: string; message: string }> = [];

  try {
    const [allKeys, products, runtime] = await Promise.all([
      keyRepo.findAll({ isCicProvided: true }),
      productRepo.findAll(),
      systemSettingsService.getRuntimeVendorApiAdapterConfig(),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const activeCicKeys = allKeys.filter(
      (k) => k.isCicProvided && k.vendorStatus !== "revoked",
    );

    // =========================================================================
    // PHASE A: Vendor OpenAPI Keys (`expiryMode === "vendor_api"`)
    // Prioritizes oldest-checked keys (`ORDER BY last_checked_at ASC NULLS FIRST LIMIT batchLimit`)
    // Runs with max concurrency = 5, enforces BR-5.2.1 (No-Null-Overwrite) & BR-5.2.5 (Smart Diff)
    // =========================================================================
    if (runtime.enabled) {
      const vendorApiCandidates: LicenseKey[] = activeCicKeys
        .filter((k) => {
          const prod = k.productId ? productMap.get(k.productId) : undefined;
          return prod?.expiryMode === "vendor_api";
        })
        .sort((a, b) => {
          if (a.lastCheckedAt === null && b.lastCheckedAt === null) {
            return a.createdAt.localeCompare(b.createdAt);
          }
          if (a.lastCheckedAt === null) return -1;
          if (b.lastCheckedAt === null) return 1;
          return a.lastCheckedAt.localeCompare(b.lastCheckedAt);
        })
        .slice(0, runtime.batchLimit);

      const adapter = createVendorOpenApiAdapter(runtime.adapterConfig);

      await runWithConcurrency(
        vendorApiCandidates,
        runtime.concurrency,
        async (key) => {
          recordsProcessed += 1;
          vendorApiChecked += 1;
          const checkedAt = new Date().toISOString();

          const res = await adapter.querySerialKey(key.keyCode);

          if (!res.ok || !res.vendorStatus) {
            vendorApiFailed += 1;
            const msg = res.errorMessage ?? "OpenAPI hãng không phản hồi.";
            errors.push({ keyCode: key.keyCode, message: msg });

            await keyRepo.applyVendorSyncUpdate(key.id, { lastCheckedAt: checkedAt });
            // BR-5.2.5: ALWAYS log errors
            await checkLogRepo.create({
              licenseKeyId: key.id,
              vendorStatus: "error",
              rawPayload: {
                ...res.rawPayload,
                _latencyMs: res.latencyMs,
                _errorMessage: msg,
              },
              checkedBy: triggeredBy,
              checkedAt,
            });
            return;
          }

          // BR-5.2.1: No-Null-Overwrite on expiredAt
          const nextExpiredAt = res.expiredAt ?? key.expiredAt;
          const nextActivatedAt = res.activatedAt ?? key.activatedAt;
          const nextEffectiveStatus = computeEffectiveVendorStatus(
            res.vendorStatus,
            nextExpiredAt,
          );

          const hasChanged =
            nextEffectiveStatus !== key.vendorStatus ||
            nextActivatedAt !== key.activatedAt ||
            nextExpiredAt !== key.expiredAt;

          await keyRepo.applyVendorSyncUpdate(key.id, {
            vendorStatus: res.vendorStatus,
            activatedAt: res.activatedAt,
            expiredAt: res.expiredAt,
            lastCheckedAt: checkedAt,
          });

          if (hasChanged) {
            recordsUpdated += 1;
            // BR-5.2.5: Smart Diff Logging — write log when status or dates actually changed
            await checkLogRepo.create({
              licenseKeyId: key.id,
              vendorStatus: nextEffectiveStatus,
              rawPayload: {
                ...res.rawPayload,
                _latencyMs: res.latencyMs,
              },
              checkedBy: triggeredBy,
              checkedAt,
            });
          } else {
            smartDiffSkippedLogs += 1;
          }
        },
      );
    }

    // =========================================================================
    // PHASE B: Fixed-Months & Subscription Expiry Status Recalculation
    // Syncs persisted `vendorStatus` with `computeEffectiveVendorStatus`
    // =========================================================================
    const now = new Date();
    const nowIso = now.toISOString();
    const expiryTrackedKeys = activeCicKeys.filter((k) => {
      const prod = k.productId ? productMap.get(k.productId) : undefined;
      return k.expiredAt !== null && prod?.expiryMode !== "vendor_api";
    });

    for (const key of expiryTrackedKeys) {
      recordsProcessed += 1;
      fixedMonthsSynced += 1;
      const computed = computeEffectiveVendorStatus(
        key.vendorStatus,
        key.expiredAt,
        now,
      );
      if (computed !== key.vendorStatus) {
        await keyRepo.applyVendorSyncUpdate(key.id, {
          vendorStatus: computed,
          lastCheckedAt: nowIso,
        });
        recordsUpdated += 1;
      }
    }

    const finalStatus =
      vendorApiFailed === 0
        ? "success"
        : vendorApiFailed < vendorApiChecked || fixedMonthsSynced > 0
          ? "partial"
          : "failed";

    return await syncRepo.finish(syncLogId, {
      status: finalStatus,
      recordsProcessed,
      recordsCreated: 0,
      recordsUpdated,
      errorDetails: {
        vendorApiChecked,
        vendorApiFailed,
        smartDiffSkippedLogs,
        fixedMonthsSynced,
        errors: errors.slice(0, 25),
      },
    });
  } catch (err) {
    return await syncRepo.finish(syncLogId, {
      status: "failed",
      recordsProcessed,
      recordsCreated: 0,
      recordsUpdated,
      errorDetails: {
        fatalError:
          err instanceof Error ? err.message : "Lỗi không xác định khi chạy Worker đồng bộ.",
        vendorApiChecked,
        vendorApiFailed,
        smartDiffSkippedLogs,
        fixedMonthsSynced,
      },
    });
  }
}

export const integrationSyncLogsService = {
  async listSyncLogs(provider?: string, limit = 30): Promise<IntegrationSyncLog[]> {
    return getIntegrationSyncLogRepository().findAll(provider, limit);
  },

  async getSyncLogById(id: string): Promise<IntegrationSyncLog | null> {
    return getIntegrationSyncLogRepository().findById(id);
  },

  /**
   * Synchronous run for internal Cron Worker (`POST /api/internal/jobs/sync-vendor-keys`) & unit tests.
   */
  async runVendorSyncSync(params: {
    syncMode: SyncMode;
    triggeredBy: string;
  }): Promise<IntegrationSyncLog> {
    const lock = await getIntegrationSyncLogRepository().acquireRunningLock({
      provider: VENDOR_MULTI_SYNC_PROVIDER,
      syncMode: params.syncMode,
      triggeredBy: params.triggeredBy,
    });
    return executeVendorSyncInsideLock(lock.id, params.triggeredBy);
  },

  /**
   * Non-blocking trigger for Admin UI (`POST /api/admin/integrations/run-vendor-sync`):
   * Immediately returns `running` sync log (`202 Accepted`) to prevent 504 Nginx timeouts,
   * while executing Phase A + Phase B asynchronously in background.
   */
  async triggerAsyncVendorSync(triggeredBy: string): Promise<IntegrationSyncLog> {
    const lock = await getIntegrationSyncLogRepository().acquireRunningLock({
      provider: VENDOR_MULTI_SYNC_PROVIDER,
      syncMode: "manual",
      triggeredBy,
    });

    queueMicrotask(() => {
      void executeVendorSyncInsideLock(lock.id, triggeredBy);
    });

    return lock;
  },
};

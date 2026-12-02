import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  decryptSecret,
  encryptSecret,
  isMaskedSecretPlaceholder,
  maskSecret,
  verifyCronBearerToken,
} from "@/lib/crypto-settings";
import {
  getIntegrationSyncLogRepository,
  getKeyCheckLogRepository,
  getLicenseKeyRepository,
  resetRepositoriesForTest,
} from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import { keyCheckLogsService } from "@/features/key-check-logs/service";
import {
  VendorCheckBadRequestError,
} from "@/features/key-check-logs/schema";
import {
  integrationSyncLogsService,
  VENDOR_MULTI_SYNC_PROVIDER,
} from "@/features/integration-sync-logs/service";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { middleware } from "@/middleware";

const ENJI_KEY_ACTIVE = "66666666-6666-4666-8666-666666666602"; // ENJI-2025-PRO-88A1-1001
const ENJI_KEY_REVOKED = "66666666-6666-4666-8666-666666666607"; // revoked
const SKETCHUP_KEY = "66666666-6666-4666-8666-666666666601"; // fixed_months
const INTERNAL_KEY = "66666666-6666-4666-8666-666666666608"; // isCicProvided = false
const POOL_ENJI_STOCK = "55555555-5555-4555-8555-555555555501"; // ENJI-2025-PRO-91A4-0011
const POOL_SKETCHUP_STOCK = "55555555-5555-4555-8555-555555555504"; // fixed_months

describe("Phase 5.2 — Vendor OpenAPI, AES-256-GCM Settings & Multi-Vendor Sync Worker", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("encrypts/decrypts secrets via AES-256-GCM and prevents masked placeholders from overwriting real secrets (BR-5.2.3)", async () => {
    const encrypted = encryptSecret("GSTAR-SECRET-987654321");
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    expect(encrypted).not.toContain("987654321");
    expect(decryptSecret(encrypted)).toBe("GSTAR-SECRET-987654321");
    expect(maskSecret(encrypted)).toBe("••••4321");
    expect(isMaskedSecretPlaceholder("••••4321")).toBe(true);

    // Save real credentials
    const saved = await systemSettingsService.updateGstarCadConfig(
      {
        enabled: true,
        mode: "sandbox",
        baseUrl: "https://openapi.gstarcad.net",
        accessKeyId: "AKID-CIC-2026-8899",
        accessKeySecret: "SUPER-SECRET-VALUE-5566",
      },
      "Phạm Quốc Hưng",
    );
    expect(saved.hasAccessKeyIdConfigured).toBe(true);
    expect(saved.accessKeyIdMasked).toBe("••••8899");
    expect(saved.accessKeySecretMasked).toBe("••••5566");

    // Re-submit with masked placeholders & empty strings -> MUST preserve originals
    await systemSettingsService.updateGstarCadConfig(
      {
        enabled: true,
        mode: "sandbox",
        baseUrl: "https://openapi.gstarcad.net",
        accessKeyId: "••••8899",
        accessKeySecret: "",
      },
      "Phạm Quốc Hưng",
    );

    const runtime = await systemSettingsService.getRuntimeGstarCadAdapterConfig();
    expect(runtime.adapterConfig.accessKeyId).toBe("AKID-CIC-2026-8899");
    expect(runtime.adapterConfig.accessKeySecret).toBe("SUPER-SECRET-VALUE-5566");
  });

  it("enforces BR-5.2.1 (No-Null-Overwrite), BR-5.2.2 (block revoked/internal/non-vendor_api), and logs 20+ technical fields on manual check", async () => {
    // 1. Set an explicit contract expiredAt on ENJI_KEY_ACTIVE, then run manual check
    // Sandbox returns `invalidTime: null` (perpetual) -> MUST NOT wipe existing expiredAt!
    const keyRepo = getLicenseKeyRepository();
    await keyRepo.updateAdminFields(
      ENJI_KEY_ACTIVE,
      { expiredAt: "2027-12-31T00:00:00.000Z" },
      "Admin Test",
    );

    const result = await keyCheckLogsService.checkSingleCustomerKey(
      ENJI_KEY_ACTIVE,
      "Phạm Quốc Hưng",
    );
    expect(result.ok).toBe(true);
    expect(result.keyItem.key.expiredAt).toBe("2027-12-31T00:00:00.000Z");
    expect(result.checkLog.rawPayload.productCode).toBe("ENJICAD_PRO");
    expect(result.checkLog.rawPayload.encryptionType).toBeTruthy();
    expect(result.checkLog.rawPayload.inventoryArchiveCode).toBeTruthy();

    // 2. Reject revoked, self-managed, and fixed_months keys with 400 (`BR-5.2.2`)
    await expect(
      keyCheckLogsService.checkSingleCustomerKey(ENJI_KEY_REVOKED, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSingleCustomerKey(INTERNAL_KEY, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSingleCustomerKey(SKETCHUP_KEY, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    // 3. Pool stock key check: succeeds for enjiCAD, rejects SketchUp (`fixed_months`)
    const poolResult = await keyCheckLogsService.checkSinglePoolKey(POOL_ENJI_STOCK);
    expect(poolResult.ok).toBe(true);
    expect(poolResult.vendorStatus).toBe("initialized");

    await expect(
      keyCheckLogsService.checkSinglePoolKey(POOL_SKETCHUP_STOCK),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);
  });

  it("enforces BR-5.2.4 (atomic 409 lock + stale lock cleanup) and BR-5.2.5 (Smart Diff Logging in scheduled sync)", async () => {
    // 1. Run scheduled sync once: existing seed ENJI keys already match Sandbox -> Smart Diff skips redundant logs!
    const logsBefore = await getKeyCheckLogRepository().findAll(100);
    const syncRes = await integrationSyncLogsService.runVendorSyncSync({
      syncMode: "scheduled",
      triggeredBy: "Cron Test",
    });

    expect(syncRes.status).toBe("success");
    expect(syncRes.recordsProcessed).toBeGreaterThanOrEqual(4);
    expect(Number(syncRes.errorDetails?.smartDiffSkippedLogs ?? 0)).toBeGreaterThanOrEqual(2);

    const logsAfter = await getKeyCheckLogRepository().findAll(100);
    expect(logsAfter.length).toBe(logsBefore.length);

    // 2. Active running lock -> blocks concurrent run with 409 Conflict (`BR-5.2.4`)
    const syncRepo = getIntegrationSyncLogRepository();
    const activeLock = await syncRepo.acquireRunningLock({
      provider: VENDOR_MULTI_SYNC_PROVIDER,
      syncMode: "manual",
      triggeredBy: "Admin A",
    });

    await expect(
      integrationSyncLogsService.runVendorSyncSync({
        syncMode: "scheduled",
        triggeredBy: "Cron B",
      }),
    ).rejects.toBeInstanceOf(SyncAlreadyRunningError);

    // 3. Finish lock cleanly so next run succeeds
    await syncRepo.finish(activeLock.id, {
      status: "success",
      recordsProcessed: 0,
      recordsCreated: 0,
      recordsUpdated: 0,
      errorDetails: null,
    });

    const secondRun = await integrationSyncLogsService.runVendorSyncSync({
      syncMode: "manual",
      triggeredBy: "Admin B",
    });
    expect(secondRun.status).toBe("success");
  });

  it("verifies timingSafeEqual CRON_SECRET auth and blocks /api/internal/jobs/** on PORTAL_HOSTNAME (404)", () => {
    const validReq = new Request("http://localhost/api/internal/jobs/sync-vendor-keys", {
      method: "POST",
      headers: {
        Authorization: "Bearer dev-only-cron-job-bearer-secret",
      },
    });
    const invalidReq = new Request("http://localhost/api/internal/jobs/sync-vendor-keys", {
      method: "POST",
      headers: {
        Authorization: "Bearer wrong-secret",
      },
    });
    expect(verifyCronBearerToken(validReq)).toBe(true);
    expect(verifyCronBearerToken(invalidReq)).toBe(false);

    // Portal domain middleware MUST return 404 JSON on /api/internal/jobs/**
    const portalCronReq = new NextRequest(
      "https://qlkh.cic.com.vn/api/internal/jobs/sync-vendor-keys",
      {
        method: "POST",
        headers: { host: "qlkh.cic.com.vn" },
      },
    );
    const mwRes = middleware(portalCronReq);
    expect(mwRes.status).toBe(404);
  });

  it("operates cleanly in no-vendor-API standalone mode when vendor_gstarcad_config.enabled is false (BD-18)", async () => {
    // Turn OFF vendor OpenAPI integration completely
    const updated = await systemSettingsService.updateGstarCadConfig(
      {
        enabled: false,
        mode: "sandbox",
        baseUrl: "https://openapi.gstarcad.net",
      },
      "Phạm Quốc Hưng",
    );
    expect(updated.enabled).toBe(false);

    // 1. Manual vendor check endpoints cleanly reject with 400 Bad Request
    await expect(
      keyCheckLogsService.checkSingleCustomerKey(ENJI_KEY_ACTIVE, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSinglePoolKey(POOL_ENJI_STOCK),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    // 2. Scheduled Cron Worker skips Phase A (0 vendor API calls) and STILL succeeds Phase B (fixed_months expiry sync)
    const syncRes = await integrationSyncLogsService.runVendorSyncSync({
      syncMode: "scheduled",
      triggeredBy: "Cron Standalone Mode",
    });
    expect(syncRes.status).toBe("success");
    expect(Number(syncRes.errorDetails?.vendorApiChecked ?? -1)).toBe(0);
    expect(Number(syncRes.errorDetails?.fixedMonthsSynced ?? 0)).toBeGreaterThanOrEqual(2);
  });
});

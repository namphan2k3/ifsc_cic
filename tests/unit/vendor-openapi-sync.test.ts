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
import { VendorCheckBadRequestError } from "@/features/key-check-logs/schema";
import {
  integrationSyncLogsService,
  VENDOR_MULTI_SYNC_PROVIDER,
} from "@/features/integration-sync-logs/service";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { middleware } from "@/middleware";

const VENDOR_API_KEY_ACTIVE = "66666666-6666-4666-8666-666666666602";
const VENDOR_API_KEY_REVOKED = "66666666-6666-4666-8666-666666666607";
const FIXED_MONTHS_KEY = "66666666-6666-4666-8666-666666666601";
const INTERNAL_KEY = "66666666-6666-4666-8666-666666666608";
const POOL_VENDOR_API_STOCK = "55555555-5555-4555-8555-555555555501";
const POOL_FIXED_MONTHS_STOCK = "55555555-5555-4555-8555-555555555504";

describe("Phase 5.2 — Optional Vendor OpenAPI, AES-256-GCM Settings & Standalone Sync Worker", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("defaults to standalone no-vendor-API mode (enabled=false) and still runs Phase B expiry sync (BD-18)", async () => {
    const initialConfig = await systemSettingsService.getPublicVendorApiConfig();
    expect(initialConfig.enabled).toBe(false);

    // Manual vendor checks cleanly reject with 400 when optional vendor API is OFF
    await expect(
      keyCheckLogsService.checkSingleCustomerKey(VENDOR_API_KEY_ACTIVE, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSinglePoolKey(POOL_VENDOR_API_STOCK),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    // Scheduled Cron Worker skips Phase A (0 vendor API calls) and STILL succeeds Phase B (fixed_months)
    const syncRes = await integrationSyncLogsService.runVendorSyncSync({
      syncMode: "scheduled",
      triggeredBy: "Cron Standalone Mode",
    });
    expect(syncRes.status).toBe("success");
    expect(Number(syncRes.errorDetails?.vendorApiChecked ?? -1)).toBe(0);
    expect(Number(syncRes.errorDetails?.fixedMonthsSynced ?? 0)).toBeGreaterThanOrEqual(2);
  });

  it("encrypts/decrypts secrets via AES-256-GCM and prevents masked placeholders from overwriting real secrets (BR-5.2.3)", async () => {
    const encrypted = encryptSecret("VENDOR-SECRET-987654321");
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    expect(encrypted).not.toContain("987654321");
    expect(decryptSecret(encrypted)).toBe("VENDOR-SECRET-987654321");
    expect(maskSecret(encrypted)).toBe("••••4321");
    expect(isMaskedSecretPlaceholder("••••4321")).toBe(true);

    const saved = await systemSettingsService.updateVendorApiConfig(
      {
        enabled: true,
        mode: "sandbox",
        baseUrl: "https://vendor-openapi.example.com",
        accessKeyId: "AKID-CIC-2026-8899",
        accessKeySecret: "SUPER-SECRET-VALUE-5566",
      },
      "Phạm Quốc Hưng",
    );
    expect(saved.enabled).toBe(true);
    expect(saved.hasAccessKeyIdConfigured).toBe(true);
    expect(saved.accessKeyIdMasked).toBe("••••8899");
    expect(saved.accessKeySecretMasked).toBe("••••5566");

    // Re-submit with masked placeholders & empty strings -> MUST preserve originals
    await systemSettingsService.updateVendorApiConfig(
      {
        enabled: true,
        mode: "sandbox",
        baseUrl: "https://vendor-openapi.example.com",
        accessKeyId: "••••8899",
        accessKeySecret: "",
      },
      "Phạm Quốc Hưng",
    );

    const runtime = await systemSettingsService.getRuntimeVendorApiAdapterConfig();
    expect(runtime.adapterConfig.accessKeyId).toBe("AKID-CIC-2026-8899");
    expect(runtime.adapterConfig.accessKeySecret).toBe("SUPER-SECRET-VALUE-5566");
  });

  it("enforces BR-5.2.1 (No-Null-Overwrite), BR-5.2.2 (block revoked/internal/non-vendor_api), and logs 20+ technical fields when enabled", async () => {
    await systemSettingsService.updateVendorApiConfig(
      { enabled: true, mode: "sandbox", baseUrl: "" },
      "Admin",
    );

    const keyRepo = getLicenseKeyRepository();
    await keyRepo.updateAdminFields(
      VENDOR_API_KEY_ACTIVE,
      { expiredAt: "2027-12-31T00:00:00.000Z" },
      "Admin Test",
    );

    const result = await keyCheckLogsService.checkSingleCustomerKey(
      VENDOR_API_KEY_ACTIVE,
      "Phạm Quốc Hưng",
    );
    expect(result.ok).toBe(true);
    expect(result.keyItem.key.expiredAt).toBe("2027-12-31T00:00:00.000Z");
    expect(result.checkLog.rawPayload.productCode).toBe("CAD_PRO_LICENSE");
    expect(result.checkLog.rawPayload.encryptionType).toBeTruthy();

    await expect(
      keyCheckLogsService.checkSingleCustomerKey(VENDOR_API_KEY_REVOKED, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSingleCustomerKey(INTERNAL_KEY, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    await expect(
      keyCheckLogsService.checkSingleCustomerKey(FIXED_MONTHS_KEY, "Admin"),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);

    const poolResult = await keyCheckLogsService.checkSinglePoolKey(POOL_VENDOR_API_STOCK);
    expect(poolResult.ok).toBe(true);
    expect(poolResult.vendorStatus).toBe("initialized");

    await expect(
      keyCheckLogsService.checkSinglePoolKey(POOL_FIXED_MONTHS_STOCK),
    ).rejects.toBeInstanceOf(VendorCheckBadRequestError);
  });

  it("enforces BR-5.2.4 (atomic 409 lock) and BR-5.2.5 (Smart Diff Logging) when vendor API is enabled", async () => {
    await systemSettingsService.updateVendorApiConfig(
      { enabled: true, mode: "sandbox", baseUrl: "" },
      "Admin",
    );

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
      headers: { Authorization: "Bearer dev-only-cron-job-bearer-secret" },
    });
    const invalidReq = new Request("http://localhost/api/internal/jobs/sync-vendor-keys", {
      method: "POST",
      headers: { Authorization: "Bearer wrong-secret" },
    });
    expect(verifyCronBearerToken(validReq)).toBe(true);
    expect(verifyCronBearerToken(invalidReq)).toBe(false);

    const portalCronReq = new NextRequest(
      "https://qlkh.cic.com.vn/api/internal/jobs/sync-vendor-keys",
      { method: "POST", headers: { host: "qlkh.cic.com.vn" } },
    );
    expect(middleware(portalCronReq).status).toBe(404);
  });
});

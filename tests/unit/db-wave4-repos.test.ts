import fs from "node:fs";
import path from "node:path";
import type { PoolClient } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { closeDbPool, withDbTransaction } from "@/lib/db/pool";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { DbKeyCheckLogRepository } from "@/features/key-check-logs/db.repo";
import { DbIntegrationSyncLogRepository } from "@/features/integration-sync-logs/db.repo";
import { SyncAlreadyRunningError } from "@/features/integration-sync-logs/schema";
import { DbEmailTemplateRepository } from "@/features/email-templates/db.repo";
import { DbAlertRuleRepository } from "@/features/alert-rules/db.repo";
import { DuplicateAlertRuleError } from "@/features/alert-rules/schema";
import { DbEmailLogRepository } from "@/features/email-logs/db.repo";
import { DbAuditLogRepository } from "@/features/audit-logs/db.repo";

const SEED_CUST_HCM_NTB = "eeeeeeee-2222-4222-8222-222222222203";
const SEED_KEY_006_1 = "eeeeeeee-6666-4666-8666-666666666603";
const SEED_TEMPLATE_EXPIRY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
const SEED_ALERT_RULE_30 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01";

class TestRollbackSentinel extends Error {
  constructor() {
    super("WAVE4_TEST_ROLLBACK");
  }
}

function loadDatabaseUrlFromEnvLocal(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return undefined;
  for (const rawLine of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "DATABASE_URL") return value;
  }
  return undefined;
}

async function runInRolledBackDbTest(
  fn: (client: PoolClient) => Promise<void>,
): Promise<void> {
  const dbUrl = loadDatabaseUrlFromEnvLocal();
  expect(dbUrl).toBeTruthy();

  const prevUrl = process.env.DATABASE_URL;
  const prevSource = process.env.DATA_SOURCE;
  process.env.DATABASE_URL = dbUrl;
  process.env.DATA_SOURCE = "db";
  resetRepositoriesForTest();

  try {
    await expect(
      withDbTransaction(async (client) => {
        await fn(client);
        throw new TestRollbackSentinel();
      }),
    ).rejects.toBeInstanceOf(TestRollbackSentinel);
  } finally {
    resetRepositoriesForTest();
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
    if (prevSource === undefined) delete process.env.DATA_SOURCE;
    else process.env.DATA_SOURCE = prevSource;
  }
}

async function expectErrorInSavepoint(
  client: PoolClient,
  spName: string,
  fn: () => Promise<unknown>,
  expected: new (...args: never[]) => Error,
): Promise<void> {
  await client.query(`SAVEPOINT ${spName}`);
  try {
    await expect(fn()).rejects.toBeInstanceOf(expected);
  } finally {
    await client.query(`ROLLBACK TO SAVEPOINT ${spName}`);
    await client.query(`RELEASE SAVEPOINT ${spName}`);
  }
}

describe("Phase 5.4B Wave 4 — 6 Automation, Email & Audit PostgreSQL Repositories (Live Supabase Cloud)", () => {
  const liveIt = process.env.RUN_LIVE_DB_TEST === "true" ? it : it.skip;

  afterAll(async () => {
    await closeDbPool();
  });

  liveIt(
    "tests DbKeyCheckLogRepository & DbIntegrationSyncLogRepository (BR-5.2.4 uq_running_sync_job + stale lock recovery)",
    async () => {
      await runInRolledBackDbTest(async (client) => {
        const keyCheckRepo = new DbKeyCheckLogRepository();
        const syncRepo = new DbIntegrationSyncLogRepository();

        // 1. Key check logs
        const createdCheck = await keyCheckRepo.create({
          licenseKeyId: SEED_KEY_006_1,
          vendorStatus: "activated",
          rawPayload: { status: "ACTIVE", device: "HCM-NTB-CAD-01", source: "wave4-test" },
          checkedBy: "Wave 4 QA",
        });
        expect(createdCheck.licenseKeyId).toBe(SEED_KEY_006_1);
        expect(createdCheck.vendorStatus).toBe("activated");

        const keyHistory = await keyCheckRepo.findByLicenseKeyId(SEED_KEY_006_1, 10);
        expect(keyHistory.some((item) => item.id === createdCheck.id)).toBe(true);

        const allChecks = await keyCheckRepo.findAll(20);
        expect(allChecks.length).toBeGreaterThanOrEqual(1);

        // 2. Integration sync logs + BR-5.2.4 partial unique running lock
        const existingLogs = await syncRepo.findAll(undefined, 20);
        expect(existingLogs.length).toBeGreaterThanOrEqual(2);

        const provider = "wave4_test_provider";
        const firstLock = await syncRepo.acquireRunningLock({
          provider,
          syncMode: "manual",
          triggeredBy: "Wave 4 QA",
        });
        expect(firstLock.status).toBe("running");

        // Second concurrent lock MUST be blocked by uq_running_sync_job (23505)
        await expectErrorInSavepoint(
          client,
          "sp_sync_lock_dup",
          () =>
            syncRepo.acquireRunningLock({
              provider,
              syncMode: "scheduled",
              triggeredBy: "Cron Worker",
            }),
          SyncAlreadyRunningError,
        );

        // Backdate started_at by 30 minutes to prove stale-lock auto-cleanup works
        await client.query(
          `UPDATE cic_license.integration_sync_logs
           SET started_at = NOW() - INTERVAL '30 minutes'
           WHERE id = $1`,
          [firstLock.id],
        );

        const secondLock = await syncRepo.acquireRunningLock({
          provider,
          syncMode: "scheduled",
          triggeredBy: "Cron Recovery",
          staleMinutes: 15,
        });
        expect(secondLock.id).not.toBe(firstLock.id);
        expect(secondLock.status).toBe("running");

        const staleReloaded = await syncRepo.findById(firstLock.id);
        expect(staleReloaded?.status).toBe("failed");

        const finished = await syncRepo.finish(secondLock.id, {
          status: "success",
          recordsProcessed: 12,
          recordsCreated: 3,
          recordsUpdated: 9,
          errorDetails: null,
        });
        expect(finished.status).toBe("success");
        expect(finished.recordsProcessed).toBe(12);
        expect(finished.finishedAt).not.toBeNull();
      });
    },
    25_000,
  );

  liveIt(
    "tests DbEmailTemplateRepository (findAll, update, resetSystemDefault) & DbAlertRuleRepository (sorted list + 23505 duplicate guard)",
    async () => {
      await runInRolledBackDbTest(async (client) => {
        const templateRepo = new DbEmailTemplateRepository();
        const ruleRepo = new DbAlertRuleRepository();

        // 1. Email templates
        const templates = await templateRepo.findAll();
        expect(templates.length).toBeGreaterThanOrEqual(8);

        const expiryTpl = await templateRepo.findByCode("EXPIRY_DIGEST_CUSTOMER");
        expect(expiryTpl?.id).toBe(SEED_TEMPLATE_EXPIRY);

        const updatedTpl = await templateRepo.update(SEED_TEMPLATE_EXPIRY, {
          name: "Tiêu đề thử nghiệm Wave 4",
          subjectTemplate: "[WAVE4 TEST] {{companyName}}",
          bodyHtmlTemplate: "<p>Nội dung chỉnh sửa Wave 4 cho {{companyName}}</p>",
          isActive: true,
        });
        expect(updatedTpl.subjectTemplate).toBe("[WAVE4 TEST] {{companyName}}");

        const restoredTpl = await templateRepo.resetSystemDefault(SEED_TEMPLATE_EXPIRY);
        expect(restoredTpl.subjectTemplate).toContain("[CIC] Thông báo bản quyền");

        // 2. Alert rules
        const rules = await ruleRepo.findAll();
        expect(rules.length).toBeGreaterThanOrEqual(6);
        expect(rules[0]?.ruleType).toBe("before_or_after_expiry");
        expect(rules[0]?.offsetDays).toBe(-30);

        const createdRule = await ruleRepo.create({
          name: "Nhắc gia hạn trước 15 ngày (Wave 4)",
          ruleType: "before_or_after_expiry",
          offsetDays: -15,
          templateId: SEED_TEMPLATE_EXPIRY,
          notifyCustomer: true,
          notifySaleOwner: true,
          ccEmails: "ops@cic.com.vn",
          isActive: true,
        });
        expect(createdRule.offsetDays).toBe(-15);

        // Duplicate (rule_type, offset_days) MUST throw DuplicateAlertRuleError
        await expectErrorInSavepoint(
          client,
          "sp_alert_rule_dup",
          () =>
            ruleRepo.create({
              name: "Trùng mốc -15 ngày",
              ruleType: "before_or_after_expiry",
              offsetDays: -15,
              templateId: SEED_TEMPLATE_EXPIRY,
              notifyCustomer: true,
              notifySaleOwner: false,
              ccEmails: null,
              isActive: true,
            }),
          DuplicateAlertRuleError,
        );

        const updatedRule = await ruleRepo.update(createdRule.id, {
          name: "Nhắc gia hạn trước 14 ngày (Wave 4)",
          ruleType: "before_or_after_expiry",
          offsetDays: -14,
          templateId: SEED_TEMPLATE_EXPIRY,
          notifyCustomer: true,
          notifySaleOwner: true,
          ccEmails: null,
          isActive: false,
        });
        expect(updatedRule.offsetDays).toBe(-14);
        expect(updatedRule.isActive).toBe(false);

        await ruleRepo.delete(createdRule.id);
        expect(await ruleRepo.findById(createdRule.id)).toBeNull();
      });
    },
    25_000,
  );

  liveIt(
    "tests DbEmailLogRepository (atomic dispatches + BR-5.3.2 anti-duplicate + CASCADE) & DbAuditLogRepository (BR-5.4.1 redaction + filters)",
    async () => {
      await runInRolledBackDbTest(async (client) => {
        const emailRepo = new DbEmailLogRepository();
        const auditRepo = new DbAuditLogRepository();

        // 1. Email logs & dispatches
        const dispatchRef = {
          licenseKeyId: SEED_KEY_006_1,
          alertRuleId: SEED_ALERT_RULE_30,
          targetDate: "2026-12-31",
        };
        expect(await emailRepo.hasDispatch(dispatchRef)).toBe(false);

        const createdLog = await emailRepo.createWithDispatches(
          {
            customerId: SEED_CUST_HCM_NTB,
            templateId: SEED_TEMPLATE_EXPIRY,
            alertRuleId: SEED_ALERT_RULE_30,
            recipientTo: "it.demo@hcm-namtrungbo.example.com",
            recipientCc: "hien.ptt@cic.com.vn",
            subject: "[CIC] Nhắc gia hạn Wave 4 Test",
            bodyHtml: "<p>Kiểm thử gửi mail Wave 4</p>",
            triggerType: "expiry_digest",
            triggerMilestoneDays: -30,
            status: "pending",
          },
          [dispatchRef],
        );
        expect(createdLog.status).toBe("pending");
        expect(createdLog.bodyHtml).toContain("<!DOCTYPE html>");
        expect(await emailRepo.hasDispatch(dispatchRef)).toBe(true);

        // Duplicate dispatch on same (license_key_id, alert_rule_id, target_date) MUST fail
        await expectErrorInSavepoint(
          client,
          "sp_dispatch_dup",
          () =>
            emailRepo.createWithDispatches(
              {
                customerId: SEED_CUST_HCM_NTB,
                templateId: SEED_TEMPLATE_EXPIRY,
                alertRuleId: SEED_ALERT_RULE_30,
                recipientTo: "it.demo@hcm-namtrungbo.example.com",
                recipientCc: null,
                subject: "Trùng dispatch",
                bodyHtml: "<p>Không được gửi lặp</p>",
                triggerType: "expiry_digest",
                triggerMilestoneDays: -30,
                status: "pending",
              },
              [dispatchRef],
            ),
          Error,
        );

        const markedSent = await emailRepo.markResult(createdLog.id, {
          status: "sent",
          retryCount: 1,
          errorMessage: null,
          sentAt: new Date().toISOString(),
        });
        expect(markedSent.status).toBe("sent");
        expect(markedSent.retryCount).toBe(1);

        const filteredLogs = await emailRepo.findAll({
          status: "sent",
          triggerType: "expiry_digest",
          customerId: SEED_CUST_HCM_NTB,
          search: "Wave 4 Test",
        });
        expect(filteredLogs.some((item) => item.id === createdLog.id)).toBe(true);

        // Delete log MUST cascade-delete dispatch row
        await emailRepo.deleteLogAndDispatches(createdLog.id);
        expect(await emailRepo.findById(createdLog.id)).toBeNull();
        expect(await emailRepo.hasDispatch(dispatchRef)).toBe(false);

        // 2. Audit logs (BR-5.4.1 sensitive redaction + immutable append-only)
        const createdAudit = await auditRepo.create({
          actorType: "admin",
          actorId: "11111111-1111-4111-8111-111111111101",
          actorName: "Phạm Quang Hưng",
          action: "WAVE4_SECURITY_TEST",
          entityType: "system_settings",
          entityId: "smtp_config",
          diffSummary: {
            smtpHost: "smtp.cic.com.vn",
            smtpPassword: "SuperSecretPassword123!",
            apiToken: "tok_live_999999",
            nested: {
              otpCode: "123456",
              safeLabel: "OK",
            },
          },
          ipAddress: "127.0.0.1",
        });

        expect(createdAudit.diffSummary.smtpHost).toBe("smtp.cic.com.vn");
        expect(createdAudit.diffSummary.smtpPassword).toBe("[REDACTED]");
        expect(createdAudit.diffSummary.apiToken).toBe("[REDACTED]");
        const nested = createdAudit.diffSummary.nested as Record<string, unknown>;
        expect(nested.otpCode).toBe("[REDACTED]");
        expect(nested.safeLabel).toBe("OK");

        const foundAudit = await auditRepo.findAll({
          actorType: "admin",
          action: "WAVE4_SECURITY_TEST",
          entityType: "system_settings",
          search: "smtp.cic.com.vn",
        });
        expect(foundAudit).toHaveLength(1);
        expect(foundAudit[0]?.id).toBe(createdAudit.id);
      });
    },
    25_000,
  );
});

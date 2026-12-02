import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import { redactSensitiveAuditFields } from "@/features/audit-logs/schema";
import { auditLogsService } from "@/features/audit-logs/service";

describe("Phase 5.4A Integrations, Audit Logs & SQL Migration 0004", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("encrypts CIC ERP & SMTP secrets with AES-256-GCM and preserves stored secrets when masked or empty (BR-5.2.3)", async () => {
    const updatedErp = await systemSettingsService.updateCicErpConfig(
      {
        enabled: true,
        apiUrl: "https://erp.cic.com.vn/api/v1/contracts/",
        readOnlyToken: "cic-erp-readonly-token-998877",
        syncIntervalMinutes: 30,
      },
      "Phạm Quốc Hưng",
    );

    expect(updatedErp.enabled).toBe(true);
    expect(updatedErp.apiUrl).toBe("https://erp.cic.com.vn/api/v1/contracts");
    expect(updatedErp.hasTokenConfigured).toBe(true);
    expect(updatedErp.readOnlyTokenMasked).toContain("••••");
    expect(updatedErp.readOnlyTokenMasked).not.toContain("cic-erp-readonly");

    // Re-saving with blank or masked placeholder must preserve encrypted token
    const preserved = await systemSettingsService.updateCicErpConfig(
      {
        enabled: true,
        apiUrl: "https://erp.cic.com.vn/api/v1/contracts",
        readOnlyToken: "••••••••8877",
        syncIntervalMinutes: 45,
      },
      "Phạm Quốc Hưng",
    );
    expect(preserved.hasTokenConfigured).toBe(true);
    expect(preserved.syncIntervalMinutes).toBe(45);

    // SMTP secret preservation + testRedirectEmail
    const updatedSmtp = await systemSettingsService.updateSmtpConfig(
      {
        mode: "smtp",
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        user: "noreply@cic.com.vn",
        pass: "super-secret-app-password-1234",
        fromName: "CIC Technology & Consultancy",
        fromAddress: "noreply@cic.com.vn",
        adminNotificationEmail: "info@cic.com.vn",
        testRedirectEmail: "qa-uat@cic.com.vn",
      },
      "Phạm Quốc Hưng",
    );
    expect(updatedSmtp.hasPassConfigured).toBe(true);
    expect(updatedSmtp.passMasked).toContain("••••");
    expect(updatedSmtp.testRedirectEmail).toBe("qa-uat@cic.com.vn");

    await systemSettingsService.updateSmtpConfig(
      {
        mode: "smtp",
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        user: "noreply@cic.com.vn",
        pass: undefined,
        fromName: "CIC Technology & Consultancy",
        fromAddress: "noreply@cic.com.vn",
        adminNotificationEmail: "info@cic.com.vn",
        testRedirectEmail: "",
      },
      "Phạm Quốc Hưng",
    );
    const runtimeSmtp = await systemSettingsService.getRuntimeSmtpConfig();
    expect(runtimeSmtp.pass).toBe("super-secret-app-password-1234");
  });

  it("deeply redacts password, secret, token, otp, hash, and encrypted blobs from Audit Logs (BR-5.4.1)", async () => {
    const scrubbed = redactSensitiveAuditFields({
      host: "smtp.gmail.com",
      pass: "raw-smtp-pass",
      accessKeySecret: "vendor-secret-999",
      readOnlyToken: "erp-token-abc",
      nested: {
        otpCode: "123456",
        passwordHash: "scrypt$abc",
        encryptedVal: "enc:v1:1122:3344:5566",
        safeField: "visible-value",
      },
    });

    expect(scrubbed.host).toBe("smtp.gmail.com");
    expect(scrubbed.pass).toBe("[REDACTED]");
    expect(scrubbed.accessKeySecret).toBe("[REDACTED]");
    expect(scrubbed.readOnlyToken).toBe("[REDACTED]");
    const nested = scrubbed.nested as Record<string, unknown>;
    expect(nested.otpCode).toBe("[REDACTED]");
    expect(nested.passwordHash).toBe("[REDACTED]");
    expect(nested.encryptedVal).toBe("[REDACTED]");
    expect(nested.safeField).toBe("visible-value");

    // Recording via auditLogsService automatically applies redaction and supports CSV export
    const created = await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: "22222222-2222-4222-8222-222222222201",
      actorName: "=HYPERLINK(\"http://evil\")",
      action: "system_setting.update_smtp",
      entityType: "system_setting",
      entityId: "smtp_config",
      diffSummary: {
        host: "smtp.gmail.com",
        pass: "top-secret-password",
      },
      ipAddress: "10.10.2.15",
    });

    expect(created).not.toBeNull();
    expect(created?.diffSummary.pass).toBe("[REDACTED]");

    const csv = await auditLogsService.exportAuditLogsCsv({
      entityType: "system_setting",
    });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).not.toContain("top-secret-password");
    // Formula injection neutralized (`'=HYPERLINK...`)
    expect(csv).toContain("'=HYPERLINK");
  });

  it("enforces strict cic_license schema isolation in Migration 0004 (no public.* or auth.* touches)", () => {
    const migrationPath = path.resolve(
      process.cwd(),
      "supabase/migrations/0004_phase5_automation_and_audit.sql",
    );
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, "utf-8");

    expect(sql).toContain("cic_license.email_alert_dispatches");
    expect(sql).toContain("REFERENCES cic_license.email_logs(id)");
    expect(sql).toContain("UNIQUE (license_key_id, alert_rule_id, target_date)");
    expect(sql).toContain("uq_running_sync_job");
    expect(sql).toContain("cic_license.integration_sync_logs");
    expect(sql).toContain("cic_license.alert_rules");
    expect(sql).toContain("cic_license.audit_logs");
    expect(sql).not.toMatch(/\bpublic\.[a-z_]+/i);
    expect(sql).not.toMatch(/\bauth\.[a-z_]+/i);
    expect(sql).not.toMatch(/\bDROP\s+SCHEMA\b/i);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  normalizeEmailTemplateHtml,
  renderEmailTemplate,
} from "@/lib/email/template-renderer";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { systemSettingsService } from "@/features/system-settings/service";
import { emailTemplatesService } from "@/features/email-templates/service";
import { alertRulesService } from "@/features/alert-rules/service";
import { DuplicateAlertRuleError } from "@/features/alert-rules/schema";
import { emailLogsService } from "@/features/email-logs/service";
import { EmailLogBadRequestError } from "@/features/email-logs/schema";
import { emailDigestEngine } from "@/features/email-logs/digest-engine";
import { middleware } from "@/middleware";

const FIXED_NOW = new Date("2026-12-02T00:30:00.000Z"); // 07:30 Asia/Ho_Chi_Minh on 2026-12-02
const FAILED_DIGEST_LOG_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccc02";
const PORTAL_AUTH_OTP_LOG_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccc03";
const EXPIRY_TEMPLATE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";

describe("Phase 5.3 — Email Templates, Alert Rules, Digest Engine & Email Logs", () => {
  beforeEach(() => {
    resetRepositoriesForTest();
  });

  it("escapes 100% of user/entity text tokens against XSS while rendering safe server-built keysTableHtml (BR-5.3.5)", () => {
    const rendered = renderEmailTemplate(
      "Thông báo {{companyName}}",
      "<p>Đơn vị: {{companyName}}</p>{{keysTableHtml}}",
      {
        companyName: '<script>alert("xss")</script> & Công ty A',
        keysTableHtml: "<table><tr><td>SAFE</td></tr></table>",
      },
    );

    expect(rendered.bodyHtml).not.toContain("<script>");
    expect(rendered.bodyHtml).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Công ty A");
    expect(rendered.bodyHtml).toContain("<table><tr><td>SAFE</td></tr></table>");

    // RichTextBox normalizer: restores %7B%7B...%7D%7D in href, unwraps <p>{{keysTableHtml}}</p>, strips <script>/on*
    const normalized = normalizeEmailTemplateHtml(
      '<p onclick="evil()">Xem tại <a href="%7B%7BportalUrl%7D%7D">Portal</a></p><p>{{keysTableHtml}}</p><script>alert(1)</script>',
    );
    expect(normalized).toContain('href="{{portalUrl}}"');
    expect(normalized).not.toContain("<p>{{keysTableHtml}}</p>");
    expect(normalized).toContain("{{keysTableHtml}}");
    expect(normalized).not.toContain("<script>");
    expect(normalized).not.toContain("onclick=");
  });

  it("enforces Unique (ruleType, offsetDays), validates ccEmails, and supports template reset/send-test", async () => {
    const templates = await emailTemplatesService.listTemplates();
    expect(templates).toHaveLength(8);

    // Update & reset system template
    await emailTemplatesService.updateTemplate(EXPIRY_TEMPLATE_ID, {
      name: "Mẫu đã chỉnh sửa",
      subjectTemplate: "Tiêu đề mới {{companyName}}",
      bodyHtmlTemplate: "<p>Nội dung chỉnh sửa {{companyName}}</p>",
      isActive: true,
    });
    const restored = await emailTemplatesService.resetTemplateToDefault(EXPIRY_TEMPLATE_ID);
    expect(restored.subjectTemplate).toContain("[CIC] Thông báo bản quyền");

    // Duplicate rule (-30) -> 409 Conflict
    await expect(
      alertRulesService.createAlertRule({
        name: "Trùng mốc -30",
        ruleType: "before_or_after_expiry",
        offsetDays: -30,
        templateId: EXPIRY_TEMPLATE_ID,
        notifyCustomer: true,
        notifySaleOwner: false,
      }),
    ).rejects.toBeInstanceOf(DuplicateAlertRuleError);

    // Invalid CC email -> rejected
    await expect(
      alertRulesService.createAlertRule({
        name: "Mốc -15 lỗi CC",
        ruleType: "before_or_after_expiry",
        offsetDays: -15,
        templateId: EXPIRY_TEMPLATE_ID,
        notifyCustomer: true,
        notifySaleOwner: true,
        ccEmails: "good@cic.com.vn, not-an-email",
      }),
    ).rejects.toThrow(/Email CC không hợp lệ/);

    // Valid custom rule (-15) -> created cleanly
    const created = await alertRulesService.createAlertRule({
      name: "Nhắc trước 15 ngày",
      ruleType: "before_or_after_expiry",
      offsetDays: -15,
      templateId: EXPIRY_TEMPLATE_ID,
      notifyCustomer: true,
      notifySaleOwner: true,
      ccEmails: "cskh@cic.com.vn, cskh@cic.com.vn",
    });
    expect(created.rule.offsetDays).toBe(-15);
    expect(created.rule.ccEmails).toBe("cskh@cic.com.vn");
  });

  it("runs Asia/Ho_Chi_Minh 3-day Catch-up Window Dry-Run & idempotent Digest send without duplicates (BR-5.3.1, BR-5.3.2)", async () => {
    // On 2026-12-02, ENJI-2025-DEMO-0001 (expiredAt=2026-10-01) is at +62 days -> hits +60 rule catch-up window [60..62]!
    const dryRun1 = await emailDigestEngine.runDryRun(FIXED_NOW);
    expect(dryRun1.todayVietnam).toBe("2026-12-02");
    expect(dryRun1.matchedKeysCount).toBeGreaterThanOrEqual(1);
    expect(dryRun1.customerEmailsCount).toBeGreaterThanOrEqual(1);
    expect(dryRun1.saleEmailsCount).toBeGreaterThanOrEqual(1);

    // Execute digest send -> sends Customer + Sale digest and records email_alert_dispatches
    const exec1 = await emailDigestEngine.executeDigestSend({
      syncMode: "scheduled",
      triggeredBy: "Cron Test",
      now: FIXED_NOW,
    });
    expect(exec1.emailsAttempted).toBe(dryRun1.customerEmailsCount + dryRun1.saleEmailsCount);
    expect(exec1.emailsSent).toBe(exec1.emailsAttempted);

    // Re-running Dry-Run on the same day MUST return 0 matches (100% idempotent anti-duplicate!)
    const dryRun2 = await emailDigestEngine.runDryRun(FIXED_NOW);
    expect(dryRun2.matchedKeysCount).toBe(0);
    expect(dryRun2.items).toHaveLength(0);
  });

  it("enforces BR-5.3.4 (blocks Resend on portal_auth OTP) and BR-5.3.5 (testRedirectEmail interception)", async () => {
    // 1. portal_auth OTP log MUST NOT be resendable
    await expect(
      emailLogsService.resendLog(PORTAL_AUTH_OTP_LOG_ID),
    ).rejects.toBeInstanceOf(EmailLogBadRequestError);

    // 2. Failed expiry_digest log CAN be resent cleanly
    const resent = await emailLogsService.resendLog(FAILED_DIGEST_LOG_ID);
    expect(resent.log.status).toBe("sent");
    expect(resent.log.retryCount).toBe(2);

    // 3. testRedirectEmail redirects outgoing mail safely with [TEST -> original] prefix
    await systemSettingsService.updateSmtpConfig(
      {
        mode: "simulated",
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        user: "",
        fromName: "CIC Technology & Consultancy",
        fromAddress: "noreply@cic.com.vn",
        adminNotificationEmail: "info@cic.com.vn",
        testRedirectEmail: "uat-qa@cic.com.vn",
      },
      "Phạm Quốc Hưng",
    );

    const testSent = await emailTemplatesService.sendTestEmail(EXPIRY_TEMPLATE_ID, {
      recipientEmail: "real-customer@evnspc.vn",
    });
    expect(testSent.log.recipientTo).toBe("uat-qa@cic.com.vn");
    expect(testSent.log.subject).toContain("[TEST → real-customer@evnspc.vn]");
    expect(testSent.log.status).toBe("sent");

    // 4. Portal domain middleware blocks /api/internal/jobs/send-alert-emails with 404
    const portalCronReq = new NextRequest(
      "https://qlkh.cic.com.vn/api/internal/jobs/send-alert-emails",
      { method: "POST", headers: { host: "qlkh.cic.com.vn" } },
    );
    expect(middleware(portalCronReq).status).toBe(404);
  });
});

import "server-only";
import { mailerService } from "@/lib/email/mailer";
import {
  getAlertRuleRepository,
  getCustomerRepository,
  getEmailLogRepository,
  getEmailTemplateRepository,
} from "@/lib/repo-factory";
import {
  EmailLogBadRequestError,
  EmailLogNotFoundError,
  type DispatchKeyRef,
  type EmailLog,
  type EmailLogListItem,
  type EmailTriggerType,
} from "./schema";
import type { EmailLogFilter } from "./repository";

function isLogResendable(log: EmailLog): boolean {
  // BR-5.3.4: Strictly forbid resending expired OTP / password reset auth emails
  if (log.triggerType === "portal_auth") return false;
  return log.status === "failed" || log.status === "pending";
}

async function enrichLogs(logs: EmailLog[]): Promise<EmailLogListItem[]> {
  const [customers, templates, rules] = await Promise.all([
    getCustomerRepository().findAll(),
    getEmailTemplateRepository().findAll(),
    getAlertRuleRepository().findAll(),
  ]);
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const templateMap = new Map(templates.map((t) => [t.id, t]));
  const ruleMap = new Map(rules.map((r) => [r.id, r]));

  return logs.map((log) => ({
    log,
    companyName: log.customerId ? (customerMap.get(log.customerId)?.companyName ?? null) : null,
    templateCode: log.templateId ? (templateMap.get(log.templateId)?.code ?? null) : null,
    alertRuleName: log.alertRuleId ? (ruleMap.get(log.alertRuleId)?.name ?? null) : null,
    canResend: isLogResendable(log),
  }));
}

export interface DispatchAndSendParams {
  customerId: string | null;
  templateId: string | null;
  alertRuleId: string | null;
  recipientTo: string;
  recipientCc: string | null;
  subject: string;
  bodyHtml: string;
  triggerType: EmailTriggerType;
  triggerMilestoneDays: number | null;
  dispatches?: DispatchKeyRef[];
}

export const emailLogsService = {
  async listLogs(filter?: EmailLogFilter): Promise<EmailLogListItem[]> {
    const logs = await getEmailLogRepository().findAll(filter, 200);
    return enrichLogs(logs);
  },

  /**
   * Unified transactional send (`BR-5.3.2` & `BR-5.3.6`):
   * 1. Atomically records `email_logs (pending)` + `email_alert_dispatches` (if any).
   * 2. Sends via `mailerService.sendEmail` (respecting `testRedirectEmail`).
   * 3. Updates status to `sent` or `failed` (preserving dispatch link on failure so Cron won't duplicate).
   */
  async dispatchAndSendEmail(params: DispatchAndSendParams): Promise<EmailLogListItem> {
    const repo = getEmailLogRepository();

    if (!params.recipientTo.trim()) {
      const failedLog = await repo.createWithDispatches(
        {
          customerId: params.customerId,
          templateId: params.templateId,
          alertRuleId: params.alertRuleId,
          recipientTo: "(Thiếu email)",
          recipientCc: params.recipientCc,
          subject: params.subject,
          bodyHtml: params.bodyHtml,
          triggerType: params.triggerType,
          triggerMilestoneDays: params.triggerMilestoneDays,
          status: "failed",
          errorMessage: "Thiếu email người liên hệ hoặc email đơn vị.",
        },
        params.dispatches,
      );
      const [item] = await enrichLogs([failedLog]);
      if (!item) throw new Error("Không thể tải lại bản ghi nhật ký email.");
      return item;
    }

    const pendingLog = await repo.createWithDispatches(
      {
        customerId: params.customerId,
        templateId: params.templateId,
        alertRuleId: params.alertRuleId,
        recipientTo: params.recipientTo.trim(),
        recipientCc: params.recipientCc?.trim() || null,
        subject: params.subject,
        bodyHtml: params.bodyHtml,
        triggerType: params.triggerType,
        triggerMilestoneDays: params.triggerMilestoneDays,
        status: "pending",
      },
      params.dispatches,
    );

    const outcome = await mailerService.sendEmail({
      to: pendingLog.recipientTo,
      cc: pendingLog.recipientCc,
      subject: pendingLog.subject,
      bodyHtml: pendingLog.bodyHtml,
    });

    const finalized = await repo.markResult(pendingLog.id, {
      status: outcome.ok ? "sent" : "failed",
      errorMessage: outcome.ok ? null : outcome.errorMessage,
      sentAt: outcome.ok ? new Date().toISOString() : null,
      subject: outcome.effectiveSubject,
      recipientTo: outcome.effectiveTo,
    });

    const [item] = await enrichLogs([finalized]);
    if (!item) throw new Error("Không thể tải lại bản ghi nhật ký email.");
    return item;
  },

  /**
   * Resends a single failed/pending email log (`BR-5.3.4`).
   * Strictly blocks `portal_auth` (OTP / password reset) with 400 Bad Request.
   */
  async resendLog(id: string): Promise<EmailLogListItem> {
    const repo = getEmailLogRepository();
    const existing = await repo.findById(id);
    if (!existing) {
      throw new EmailLogNotFoundError("Không tìm thấy bản ghi lịch sử email.");
    }

    if (existing.triggerType === "portal_auth") {
      throw new EmailLogBadRequestError(
        "Không được phép gửi lại email xác thực nhạy cảm (Mã OTP / Liên kết đặt lại mật khẩu đã hết hạn).",
      );
    }

    if (existing.status === "sent") {
      throw new EmailLogBadRequestError("Email này đã được gửi thành công trước đó.");
    }

    if (!existing.recipientTo || existing.recipientTo === "(Thiếu email)") {
      throw new EmailLogBadRequestError(
        "Không thể gửi lại vì thiếu địa chỉ email người nhận hợp lệ.",
      );
    }

    const outcome = await mailerService.sendEmail({
      to: existing.recipientTo,
      cc: existing.recipientCc,
      subject: existing.subject,
      bodyHtml: existing.bodyHtml,
    });

    const updated = await repo.markResult(existing.id, {
      status: outcome.ok ? "sent" : "failed",
      retryCount: existing.retryCount + 1,
      errorMessage: outcome.ok ? null : outcome.errorMessage,
      sentAt: outcome.ok ? new Date().toISOString() : null,
    });

    const [item] = await enrichLogs([updated]);
    if (!item) throw new Error("Không thể tải lại bản ghi nhật ký email.");
    return item;
  },

  async retryAllFailed(): Promise<{
    attempted: number;
    succeeded: number;
    failed: number;
  }> {
    const allFailed = await getEmailLogRepository().findAll({ status: "failed" }, 200);
    const retryable = allFailed.filter(
      (l) => isLogResendable(l) && l.recipientTo !== "(Thiếu email)",
    );

    let succeeded = 0;
    let failed = 0;

    for (const log of retryable) {
      const res = await this.resendLog(log.id);
      if (res.log.status === "sent") succeeded += 1;
      else failed += 1;
    }

    return {
      attempted: retryable.length,
      succeeded,
      failed,
    };
  },

  async sendAdHocTestEmail(params: {
    to: string;
    subject: string;
    bodyHtml: string;
  }): Promise<{
    ok: boolean;
    status: "sent" | "failed";
    effectiveTo: string;
    redirected: boolean;
    errorMessage: string | null;
  }> {
    const repo = getEmailLogRepository();
    const pending = await repo.createWithDispatches({
      customerId: null,
      templateId: null,
      alertRuleId: null,
      recipientTo: params.to.trim(),
      recipientCc: null,
      subject: params.subject,
      bodyHtml: params.bodyHtml,
      triggerType: "test",
      triggerMilestoneDays: null,
      status: "pending",
    });

    const outcome = await mailerService.sendEmail({
      to: params.to.trim(),
      subject: params.subject,
      bodyHtml: params.bodyHtml,
    });

    await repo.markResult(pending.id, {
      status: outcome.ok ? "sent" : "failed",
      errorMessage: outcome.errorMessage,
      sentAt: outcome.ok ? new Date().toISOString() : null,
      recipientTo: outcome.effectiveTo,
      subject: outcome.effectiveSubject,
    });

    return {
      ok: outcome.ok,
      status: outcome.ok ? "sent" : "failed",
      effectiveTo: outcome.effectiveTo,
      redirected: outcome.redirected,
      errorMessage: outcome.errorMessage,
    };
  },
};

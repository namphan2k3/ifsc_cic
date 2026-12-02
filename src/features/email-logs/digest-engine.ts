import "server-only";
import { buildKeysTableHtml, type EmailKeyTableRow } from "@/lib/email/cic-email-wrapper";
import { renderEmailTemplate } from "@/lib/email/template-renderer";
import {
  getEmailTemplateRepository,
  getIntegrationSyncLogRepository,
} from "@/lib/repo-factory";
import { formatAlertOffsetLabel } from "@/features/alert-rules/schema";
import type { DispatchKeyRef } from "./schema";
import { emailLogsService } from "./service";
import {
  computeDigestBundles,
  formatYmdDdMmYyyy,
  type DigestDryRunResult,
  type DigestExecutionResult,
  type DigestPreviewItem,
} from "./digest-planner";

export const EMAIL_ALERTS_PROVIDER = "email_alert_digest";
export type { DigestDryRunResult, DigestExecutionResult, DigestPreviewItem };

export const emailDigestEngine = {
  async runDryRun(now: Date = new Date()): Promise<DigestDryRunResult> {
    const built = await computeDigestBundles(now);
    const items: DigestPreviewItem[] = [];

    for (const bundle of built.customerBundles) {
      items.push({
        groupType: "customer",
        ruleId: bundle.rule.id,
        ruleName: bundle.rule.name,
        offsetDays: bundle.rule.offsetDays,
        offsetLabel: formatAlertOffsetLabel(bundle.rule.ruleType, bundle.rule.offsetDays),
        customerId: bundle.customerId,
        recipientLabel: bundle.companyName,
        recipientTo: bundle.recipientTo || "(Thiếu email liên hệ)",
        recipientCc: bundle.recipientCc,
        keysCount: bundle.entries.length,
        keyCodes: bundle.entries.map((e) => e.keyCode),
        missingRecipient: !bundle.recipientTo,
      });
    }

    for (const bundle of built.saleBundles) {
      items.push({
        groupType: "sale",
        ruleId: bundle.rule.id,
        ruleName: bundle.rule.name,
        offsetDays: bundle.rule.offsetDays,
        offsetLabel: formatAlertOffsetLabel(bundle.rule.ruleType, bundle.rule.offsetDays),
        customerId: null,
        recipientLabel: `Sale: ${bundle.saleOwnerName}`,
        recipientTo: bundle.saleOwnerEmail,
        recipientCc: null,
        keysCount: bundle.entries.length,
        keyCodes: bundle.entries.map((e) => e.keyCode),
        missingRecipient: false,
      });
    }

    return {
      todayVietnam: built.todayVietnam,
      activeRulesCount: built.activeRulesCount,
      matchedKeysCount: built.matchedKeysCount,
      customerEmailsCount: built.customerBundles.length,
      saleEmailsCount: built.saleBundles.length,
      items,
    };
  },

  async executeDigestSend(params: {
    syncMode: "manual" | "scheduled";
    triggeredBy: string;
    now?: Date;
  }): Promise<DigestExecutionResult> {
    const now = params.now ?? new Date();
    const syncRepo = getIntegrationSyncLogRepository();
    const lock = await syncRepo.acquireRunningLock({
      provider: EMAIL_ALERTS_PROVIDER,
      syncMode: params.syncMode,
      triggeredBy: params.triggeredBy,
    });

    let emailsAttempted = 0;
    let emailsSent = 0;
    let emailsFailed = 0;

    try {
      const built = await computeDigestBundles(now);
      const templates = await getEmailTemplateRepository().findAll();
      const templateById = new Map(templates.map((t) => [t.id, t]));
      const saleTemplate = templates.find((t) => t.code === "EXPIRY_DIGEST_SALE");
      const dispatchedByCustomer = new Set<string>();

      for (const bundle of built.customerBundles) {
        const tpl = templateById.get(bundle.rule.templateId);
        if (!tpl || !tpl.isActive) continue;

        const offsetLabel = formatAlertOffsetLabel(
          bundle.rule.ruleType,
          bundle.rule.offsetDays,
        );
        const tableRows: EmailKeyTableRow[] = bundle.entries.map((e) => ({
          productName: e.productName,
          keyCode: e.keyCode,
          expiredAtLabel: formatYmdDdMmYyyy(e.expiredAtYmd),
          statusLabel: offsetLabel,
          pcInfo: e.pcInfo,
        }));

        const { subject, bodyHtml } = renderEmailTemplate(
          tpl.subjectTemplate,
          tpl.bodyHtmlTemplate,
          {
            companyName: bundle.companyName,
            taxCode: bundle.taxCode,
            saleOwnerName: bundle.saleOwnerName ?? "Bộ phận Chăm sóc Khách hàng CIC",
            saleOwnerEmail: bundle.saleOwnerEmail ?? "",
            milestoneLabel: offsetLabel,
            totalKeysCount: bundle.entries.length,
            keysTableHtml: buildKeysTableHtml(tableRows),
          },
        );

        const dispatches: DispatchKeyRef[] = bundle.entries.map((e) => {
          dispatchedByCustomer.add(`${e.licenseKeyId}:${e.alertRule.id}:${e.targetDate}`);
          return {
            licenseKeyId: e.licenseKeyId,
            alertRuleId: e.alertRule.id,
            targetDate: e.targetDate,
          };
        });

        emailsAttempted += 1;
        const result = await emailLogsService.dispatchAndSendEmail({
          customerId: bundle.customerId,
          templateId: tpl.id,
          alertRuleId: bundle.rule.id,
          recipientTo: bundle.recipientTo,
          recipientCc: bundle.recipientCc,
          subject,
          bodyHtml,
          triggerType:
            bundle.rule.ruleType === "after_activation"
              ? "care_milestone"
              : "expiry_digest",
          triggerMilestoneDays: bundle.rule.offsetDays,
          dispatches,
        });

        if (result.log.status === "sent") emailsSent += 1;
        else emailsFailed += 1;
      }

      if (saleTemplate && saleTemplate.isActive) {
        for (const bundle of built.saleBundles) {
          const offsetLabel = formatAlertOffsetLabel(
            bundle.rule.ruleType,
            bundle.rule.offsetDays,
          );
          const tableRows: EmailKeyTableRow[] = bundle.entries.map((e) => ({
            companyName: e.companyName,
            productName: e.productName,
            keyCode: e.keyCode,
            expiredAtLabel: formatYmdDdMmYyyy(e.expiredAtYmd),
            statusLabel: offsetLabel,
            pcInfo: e.pcInfo,
          }));

          const { subject, bodyHtml } = renderEmailTemplate(
            saleTemplate.subjectTemplate,
            saleTemplate.bodyHtmlTemplate,
            {
              saleOwnerName: bundle.saleOwnerName,
              saleOwnerEmail: bundle.saleOwnerEmail,
              milestoneLabel: offsetLabel,
              totalKeysCount: bundle.entries.length,
              keysTableHtml: buildKeysTableHtml(tableRows, {
                includeCompanyColumn: true,
              }),
            },
          );

          const saleOnlyDispatches: DispatchKeyRef[] = bundle.entries
            .filter(
              (e) =>
                !dispatchedByCustomer.has(
                  `${e.licenseKeyId}:${e.alertRule.id}:${e.targetDate}`,
                ),
            )
            .map((e) => ({
              licenseKeyId: e.licenseKeyId,
              alertRuleId: e.alertRule.id,
              targetDate: e.targetDate,
            }));

          emailsAttempted += 1;
          const result = await emailLogsService.dispatchAndSendEmail({
            customerId: null,
            templateId: saleTemplate.id,
            alertRuleId: bundle.rule.id,
            recipientTo: bundle.saleOwnerEmail,
            recipientCc: null,
            subject,
            bodyHtml,
            triggerType: "sale_digest",
            triggerMilestoneDays: bundle.rule.offsetDays,
            dispatches: saleOnlyDispatches,
          });

          if (result.log.status === "sent") emailsSent += 1;
          else emailsFailed += 1;
        }
      }

      const finalStatus =
        emailsFailed === 0
          ? "success"
          : emailsSent > 0
            ? "partial"
            : "failed";

      await syncRepo.finish(lock.id, {
        status: finalStatus,
        recordsProcessed: built.matchedKeysCount,
        recordsCreated: emailsAttempted,
        recordsUpdated: emailsSent,
        errorDetails: {
          todayVietnam: built.todayVietnam,
          emailsSent,
          emailsFailed,
        },
      });

      return {
        todayVietnam: built.todayVietnam,
        syncLogId: lock.id,
        emailsAttempted,
        emailsSent,
        emailsFailed,
        matchedKeysCount: built.matchedKeysCount,
      };
    } catch (err) {
      await syncRepo.finish(lock.id, {
        status: "failed",
        recordsProcessed: 0,
        recordsCreated: emailsAttempted,
        recordsUpdated: emailsSent,
        errorDetails: {
          fatalError:
            err instanceof Error ? err.message : "Lỗi không xác định khi gửi email nhắc hạn.",
        },
      });
      throw err;
    }
  },
};

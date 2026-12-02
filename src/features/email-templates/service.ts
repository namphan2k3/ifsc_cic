import "server-only";
import {
  getSamplePreviewVariables,
  normalizeEmailTemplateHtml,
  renderEmailTemplate,
} from "@/lib/email/template-renderer";
import { getEmailTemplateRepository } from "@/lib/repo-factory";
import { emailLogsService } from "@/features/email-logs/service";
import {
  SendTestTemplateEmailSchema,
  UpdateEmailTemplateInputSchema,
  type EmailTemplate,
} from "./schema";

export const emailTemplatesService = {
  async listTemplates(): Promise<EmailTemplate[]> {
    return getEmailTemplateRepository().findAll();
  },

  async getTemplateById(id: string): Promise<EmailTemplate | null> {
    return getEmailTemplateRepository().findById(id);
  },

  async getTemplateByCode(code: string): Promise<EmailTemplate | null> {
    return getEmailTemplateRepository().findByCode(code);
  },

  async updateTemplate(id: string, rawInput: unknown): Promise<EmailTemplate> {
    const parsed = UpdateEmailTemplateInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu mẫu email không hợp lệ.",
      );
    }
    const normalizedBody = normalizeEmailTemplateHtml(
      parsed.data.bodyHtmlTemplate,
    );
    return getEmailTemplateRepository().update(id, {
      ...parsed.data,
      bodyHtmlTemplate: normalizedBody,
    });
  },

  async resetTemplateToDefault(id: string): Promise<EmailTemplate> {
    return getEmailTemplateRepository().resetSystemDefault(id);
  },

  async sendTestEmail(templateId: string, rawInput: unknown) {
    const parsed = SendTestTemplateEmailSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Địa chỉ email nhận thư thử không hợp lệ.",
      );
    }

    const template = await getEmailTemplateRepository().findById(templateId);
    if (!template) {
      throw new Error("Không tìm thấy mẫu email để gửi thử.");
    }

    const subjectTpl = parsed.data.subjectTemplate ?? template.subjectTemplate;
    const bodyTpl = parsed.data.bodyHtmlTemplate ?? template.bodyHtmlTemplate;
    const { subject, bodyHtml } = renderEmailTemplate(
      subjectTpl,
      bodyTpl,
      getSamplePreviewVariables(),
    );

    return emailLogsService.dispatchAndSendEmail({
      customerId: null,
      templateId: template.id,
      alertRuleId: null,
      recipientTo: parsed.data.recipientEmail,
      recipientCc: null,
      subject: `[Gửi thử] ${subject}`,
      bodyHtml,
      triggerType: "test",
      triggerMilestoneDays: null,
    });
  },
};

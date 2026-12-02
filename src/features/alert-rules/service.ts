import "server-only";
import {
  getAlertRuleRepository,
  getEmailTemplateRepository,
} from "@/lib/repo-factory";
import {
  formatAlertOffsetLabel,
  normalizeAndValidateCcEmails,
  UpsertAlertRuleInputSchema,
  type AlertRule,
  type AlertRuleListItem,
} from "./schema";

async function enrichRules(rules: AlertRule[]): Promise<AlertRuleListItem[]> {
  const templates = await getEmailTemplateRepository().findAll();
  const tplMap = new Map(templates.map((t) => [t.id, t]));

  return rules.map((rule) => {
    const tpl = tplMap.get(rule.templateId);
    return {
      rule,
      templateCode: tpl?.code ?? "UNKNOWN",
      templateName: tpl?.name ?? "Mẫu email không tồn tại",
      offsetLabel: formatAlertOffsetLabel(rule.ruleType, rule.offsetDays),
    };
  });
}

export const alertRulesService = {
  async listAlertRules(): Promise<AlertRuleListItem[]> {
    const rules = await getAlertRuleRepository().findAll();
    return enrichRules(rules);
  },

  async createAlertRule(rawInput: unknown): Promise<AlertRuleListItem> {
    const parsed = UpsertAlertRuleInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu lịch nhắc hạn không hợp lệ.",
      );
    }
    const tpl = await getEmailTemplateRepository().findById(parsed.data.templateId);
    if (!tpl) {
      throw new Error("Mẫu email được chọn không tồn tại.");
    }

    const ccEmails = normalizeAndValidateCcEmails(parsed.data.ccEmails);
    const created = await getAlertRuleRepository().create({
      ...parsed.data,
      ccEmails,
    });
    const [enriched] = await enrichRules([created]);
    if (!enriched) throw new Error("Không thể tải lại cấu hình vừa tạo.");
    return enriched;
  },

  async updateAlertRule(id: string, rawInput: unknown): Promise<AlertRuleListItem> {
    const parsed = UpsertAlertRuleInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật lịch nhắc không hợp lệ.",
      );
    }
    const tpl = await getEmailTemplateRepository().findById(parsed.data.templateId);
    if (!tpl) {
      throw new Error("Mẫu email được chọn không tồn tại.");
    }

    const ccEmails = normalizeAndValidateCcEmails(parsed.data.ccEmails);
    const updated = await getAlertRuleRepository().update(id, {
      ...parsed.data,
      ccEmails,
    });
    const [enriched] = await enrichRules([updated]);
    if (!enriched) throw new Error("Không thể tải lại cấu hình vừa cập nhật.");
    return enriched;
  },

  async deleteAlertRule(id: string): Promise<void> {
    return getAlertRuleRepository().delete(id);
  },
};

import { z } from "zod";

export const AlertRuleTypeEnum = z.enum([
  "before_or_after_expiry",
  "after_activation",
]);
export type AlertRuleType = z.infer<typeof AlertRuleTypeEnum>;

export const ALERT_RULE_TYPE_LABELS: Record<AlertRuleType, string> = {
  before_or_after_expiry: "Trước / Sau ngày hết hạn",
  after_activation: "Chăm sóc sau bàn giao / kích hoạt (Vĩnh viễn)",
};

const EmailSchema = z.string().email();

export function normalizeAndValidateCcEmails(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return null;

  for (const email of parts) {
    if (!EmailSchema.safeParse(email).success) {
      throw new Error(`Địa chỉ Email CC không hợp lệ: "${email}".`);
    }
  }
  return Array.from(new Set(parts)).join(", ");
}

export function formatAlertOffsetLabel(
  ruleType: AlertRuleType,
  offsetDays: number,
): string {
  if (ruleType === "after_activation") {
    return `Sau bàn giao / kích hoạt ${offsetDays} ngày`;
  }
  if (offsetDays < 0) return `Trước khi hết hạn ${Math.abs(offsetDays)} ngày`;
  if (offsetDays === 0) return "Đúng ngày hết hạn";
  return `Sau khi quá hạn ${offsetDays} ngày`;
}

export const AlertRuleSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).max(180),
  ruleType: AlertRuleTypeEnum,
  offsetDays: z.number().int().min(-365).max(3650),
  templateId: z.string().uuid(),
  notifyCustomer: z.boolean().default(true),
  notifySaleOwner: z.boolean().default(true),
  ccEmails: z.string().nullable().default(null),
  isActive: z.boolean().default(true),
  updatedAt: z.string(),
});
export type AlertRule = z.infer<typeof AlertRuleSchema>;

export interface AlertRuleListItem {
  rule: AlertRule;
  templateCode: string;
  templateName: string;
  offsetLabel: string;
}

export const UpsertAlertRuleInputSchema = z
  .object({
    name: z.string().trim().min(2, "Tên mốc nhắc hạn tối thiểu 2 ký tự.").max(180),
    ruleType: AlertRuleTypeEnum,
    offsetDays: z.number().int().min(-365).max(3650),
    templateId: z.string().uuid("Vui lòng chọn mẫu email hợp lệ."),
    notifyCustomer: z.boolean().default(true),
    notifySaleOwner: z.boolean().default(true),
    ccEmails: z.string().optional().nullable(),
    isActive: z.boolean().default(true),
  })
  .superRefine((val, ctx) => {
    if (val.ruleType === "after_activation" && val.offsetDays <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mốc chăm sóc sau kích hoạt bắt buộc là số ngày dương (VD: 365, 730).",
        path: ["offsetDays"],
      });
    }
    if (!val.notifyCustomer && !val.notifySaleOwner) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần chọn ít nhất 01 đối tượng nhận (Khách hàng hoặc Sale phụ trách).",
        path: ["notifyCustomer"],
      });
    }
  });

export type UpsertAlertRuleInput = z.infer<typeof UpsertAlertRuleInputSchema>;

export class DuplicateAlertRuleError extends Error {
  readonly statusCode = 409;
  constructor(ruleType: AlertRuleType, offsetDays: number) {
    super(
      `Đã tồn tại lịch nhắc cho mốc "${formatAlertOffsetLabel(ruleType, offsetDays)}". Không thể tạo trùng để tránh gửi email đôi.`,
    );
    this.name = "DuplicateAlertRuleError";
  }
}

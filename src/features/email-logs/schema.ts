import { z } from "zod";

export const EmailLogStatusEnum = z.enum(["pending", "sent", "failed"]);
export type EmailLogStatus = z.infer<typeof EmailLogStatusEnum>;

export const EMAIL_LOG_STATUS_LABELS: Record<EmailLogStatus, string> = {
  pending: "Đang chờ gửi",
  sent: "Đã gửi thành công",
  failed: "Gửi thất bại",
};

export const EmailTriggerTypeEnum = z.enum([
  "expiry_digest",
  "sale_digest",
  "care_milestone",
  "handover",
  "portal_auth",
  "support",
  "test",
]);
export type EmailTriggerType = z.infer<typeof EmailTriggerTypeEnum>;

export const EMAIL_TRIGGER_TYPE_LABELS: Record<EmailTriggerType, string> = {
  expiry_digest: "Nhắc hạn Khách hàng",
  sale_digest: "Báo cáo Sale phụ trách",
  care_milestone: "Chăm sóc định kỳ",
  handover: "Bàn giao NĐ 30",
  portal_auth: "Xác thực Cổng KH (OTP/Reset)",
  support: "Phản hồi Hỗ trợ",
  test: "Gửi thử (Test)",
};

export const EmailLogSchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid().nullable(),
  templateId: z.string().uuid().nullable(),
  alertRuleId: z.string().uuid().nullable(),
  recipientTo: z.string(),
  recipientCc: z.string().nullable(),
  subject: z.string(),
  bodyHtml: z.string(),
  triggerType: EmailTriggerTypeEnum,
  triggerMilestoneDays: z.number().int().nullable(),
  status: EmailLogStatusEnum,
  retryCount: z.number().int().nonnegative(),
  errorMessage: z.string().nullable(),
  sentAt: z.string().nullable(),
  createdAt: z.string(),
});
export type EmailLog = z.infer<typeof EmailLogSchema>;

export interface EmailLogListItem {
  log: EmailLog;
  companyName: string | null;
  templateCode: string | null;
  alertRuleName: string | null;
  canResend: boolean;
}

export const EmailAlertDispatchSchema = z.object({
  id: z.string().uuid(),
  licenseKeyId: z.string().uuid(),
  alertRuleId: z.string().uuid(),
  targetDate: z.string(), // YYYY-MM-DD in Asia/Ho_Chi_Minh
  emailLogId: z.string().uuid(),
  createdAt: z.string(),
});
export type EmailAlertDispatch = z.infer<typeof EmailAlertDispatchSchema>;

export interface DispatchKeyRef {
  licenseKeyId: string;
  alertRuleId: string;
  targetDate: string;
}

export class EmailLogBadRequestError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "EmailLogBadRequestError";
  }
}

export class EmailLogNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = "EmailLogNotFoundError";
  }
}

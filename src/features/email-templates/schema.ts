import { z } from "zod";

export const EmailTemplateTypeEnum = z.enum([
  "expiry_digest",
  "sale_digest",
  "care_milestone",
  "portal_auth",
  "handover",
  "support",
  "custom",
]);
export type EmailTemplateType = z.infer<typeof EmailTemplateTypeEnum>;

export const EMAIL_TEMPLATE_TYPE_LABELS: Record<EmailTemplateType, string> = {
  expiry_digest: "Nhắc hạn Khách hàng",
  sale_digest: "Báo cáo Sale phụ trách",
  care_milestone: "Chăm sóc định kỳ",
  portal_auth: "Xác thực Cổng KH",
  handover: "Bàn giao NĐ 30",
  support: "Phản hồi Hỗ trợ",
  custom: "Mẫu tùy chỉnh",
};

export const EmailTemplateSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(2).max(80),
  name: z.string().min(2).max(180),
  templateType: EmailTemplateTypeEnum,
  isSystemTemplate: z.boolean().default(false),
  subjectTemplate: z.string().min(2).max(300),
  bodyHtmlTemplate: z.string().min(5),
  isActive: z.boolean().default(true),
  updatedAt: z.string(),
});
export type EmailTemplate = z.infer<typeof EmailTemplateSchema>;

export const UpdateEmailTemplateInputSchema = z.object({
  name: z.string().trim().min(2, "Tên mẫu tối thiểu 2 ký tự.").max(180),
  subjectTemplate: z
    .string()
    .trim()
    .min(2, "Tiêu đề email không được để trống.")
    .max(300),
  bodyHtmlTemplate: z
    .string()
    .trim()
    .min(10, "Nội dung HTML mẫu email quá ngắn."),
  isActive: z.boolean(),
});
export type UpdateEmailTemplateInput = z.infer<
  typeof UpdateEmailTemplateInputSchema
>;

export const SendTestTemplateEmailSchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .email("Địa chỉ email nhận thư thử không hợp lệ."),
  subjectTemplate: z.string().trim().min(2).max(300).optional(),
  bodyHtmlTemplate: z.string().trim().min(5).optional(),
});

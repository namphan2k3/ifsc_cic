import { z } from "zod";
import type { LicenseUsageStatus } from "@/features/license-keys/schema";

export const SupportRequestTypeEnum = z.enum([
  "deactivate_transfer",
  "activation_error",
  "renewal_quote",
  "other",
]);
export type SupportRequestType = z.infer<typeof SupportRequestTypeEnum>;

export const SUPPORT_REQUEST_TYPE_LABELS: Record<SupportRequestType, string> = {
  deactivate_transfer: "Đổi máy / Hủy kích hoạt máy cũ",
  activation_error: "Lỗi kích hoạt / Cài đặt",
  renewal_quote: "Báo giá gia hạn / Mua thêm",
  other: "Yêu cầu hỗ trợ khác",
};

export const SupportRequestStatusEnum = z.enum([
  "open",
  "processing",
  "resolved",
  "closed",
]);
export type SupportRequestStatus = z.infer<typeof SupportRequestStatusEnum>;

export const SUPPORT_REQUEST_STATUS_LABELS: Record<SupportRequestStatus, string> = {
  open: "Mới tiếp nhận",
  processing: "Đang xử lý",
  resolved: "Đã xử lý",
  closed: "Đã đóng",
};

export const SupportRequestSchema = z.object({
  id: z.string().uuid(),
  ticketCode: z.string().min(5).max(40),
  customerId: z.string().uuid(),
  contactId: z.string().uuid().nullable(),
  licenseKeyId: z.string().uuid().nullable(),
  requestType: SupportRequestTypeEnum,
  subject: z.string().min(1).max(250),
  description: z.string().min(1).max(3000),
  oldPcInfo: z.string().max(400).nullable(),
  newPcInfo: z.string().max(400).nullable(),
  status: SupportRequestStatusEnum,
  adminReply: z.string().max(3000).nullable(),
  handledBy: z.string().max(160).nullable(),
  resolvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SupportRequest = z.infer<typeof SupportRequestSchema>;

const OptionalShortText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const CreatePortalSupportRequestInputSchema = z.object({
  requestType: SupportRequestTypeEnum,
  licenseKeyId: z
    .string()
    .uuid("Bản quyền liên quan không hợp lệ.")
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  subject: z
    .string()
    .trim()
    .min(5, "Tiêu đề yêu cầu tối thiểu 5 ký tự.")
    .max(250, "Tiêu đề tối đa 250 ký tự."),
  description: z
    .string()
    .trim()
    .min(10, "Vui lòng mô tả chi tiết tối thiểu 10 ký tự.")
    .max(3000, "Mô tả tối đa 3.000 ký tự."),
  oldPcInfo: OptionalShortText(400),
  newPcInfo: OptionalShortText(400),
});
export type CreatePortalSupportRequestInput = z.infer<
  typeof CreatePortalSupportRequestInputSchema
>;

export const AdminHandleSupportRequestInputSchema = z.object({
  status: SupportRequestStatusEnum,
  adminReply: z
    .string()
    .trim()
    .max(3000, "Nội dung phản hồi tối đa 3.000 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  keySyncAction: z
    .enum(["keep", "set_maintenance", "clear_to_unused"])
    .default("keep"),
});
export type AdminHandleSupportRequestInput = z.infer<
  typeof AdminHandleSupportRequestInputSchema
>;

export interface CreateSupportRequestRecord {
  customerId: string;
  contactId: string | null;
  licenseKeyId: string | null;
  requestType: SupportRequestType;
  subject: string;
  description: string;
  oldPcInfo: string | null;
  newPcInfo: string | null;
}

export interface SupportRequestListItem {
  ticket: SupportRequest;
  companyName: string;
  taxCode: string;
  leadUnit: string | null;
  saleOwnerName: string | null;
  saleOwnerEmail: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  keyCode: string | null;
  productName: string | null;
  deactivationNote: string | null;
  keyUsageStatus: LicenseUsageStatus | null;
  canHandle: boolean;
}

export interface PortalSelectableKeyOption {
  id: string;
  keyCode: string;
  productName: string;
  expiredAt: string | null;
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
  deactivationNote: string | null;
}

export class DuplicateActiveTicketError extends Error {
  public readonly statusCode = 409;
  public readonly existingTicketId: string;
  public readonly existingTicketCode: string;

  constructor(existingTicketId: string, existingTicketCode: string) {
    super(
      `Bản quyền này đang có yêu cầu ${existingTicketCode} cùng loại chưa hoàn tất. Vui lòng theo dõi trực tiếp yêu cầu đang mở.`,
    );
    this.name = "DuplicateActiveTicketError";
    this.existingTicketId = existingTicketId;
    this.existingTicketCode = existingTicketCode;
  }
}

export class ForbiddenSupportActionError extends Error {
  public readonly statusCode = 403;

  constructor(message = "Tài khoản không có quyền xử lý nhóm yêu cầu hỗ trợ này.") {
    super(message);
    this.name = "ForbiddenSupportActionError";
  }
}

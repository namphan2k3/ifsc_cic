import { z } from "zod";

export const HandoverDocTypeEnum = z.enum(["handover_minute", "usage_certificate"]);
export type HandoverDocType = z.infer<typeof HandoverDocTypeEnum>;

export const DOC_TYPE_LABELS: Record<HandoverDocType, string> = {
  handover_minute: "Biên bản bàn giao (BBBG-CIC)",
  usage_certificate: "Giấy xác nhận bản quyền (GXN-CIC)",
};

export const KeyDisplayModeEnum = z.enum(["full", "masked", "summary_only"]);
export type KeyDisplayMode = z.infer<typeof KeyDisplayModeEnum>;

export const HandoverDocStatusEnum = z.enum(["draft", "issued", "revoked"]);
export type HandoverDocStatus = z.infer<typeof HandoverDocStatusEnum>;

export const DOC_STATUS_LABELS: Record<HandoverDocStatus, string> = {
  draft: "Bản nháp",
  issued: "Đã phát hành",
  revoked: "Đã thu hồi",
};

export const CustomerLegalSnapshotSchema = z.object({
  companyName: z.string(),
  taxCode: z.string(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
});
export type CustomerLegalSnapshot = z.infer<typeof CustomerLegalSnapshotSchema>;

export const SnapshotLineItemSchema = z.object({
  productName: z.string(),
  vendorName: z.string(),
  version: z.string().nullable(),
  licenseTypeLabel: z.string().nullable(),
  unitLabel: z.string().default("Bộ"),
  quantity: z.number().int().positive(),
  /** Always null when `keyDisplayMode === "summary_only"` (`GXN-CIC`). */
  keyDisplay: z.string().nullable(),
  validityLabel: z.string(),
  warrantyInfo: z.string().nullable(),
});
export type SnapshotLineItem = z.infer<typeof SnapshotLineItemSchema>;

export const HandoverDocumentSchema = z.object({
  id: z.string().uuid(),
  docType: HandoverDocTypeEnum,
  docNumber: z.string().min(1).max(80),
  verificationCode: z.string().min(8).max(40),
  customerId: z.string().uuid(),
  contractId: z.string().uuid().nullable(),
  contractCodeSnapshot: z.string().nullable(),
  contractSignedDateSnapshot: z.string().nullable(),
  issuePlace: z.string().min(1).max(100),
  issueDate: z.string().min(10).max(20),
  legalBasesJson: z.array(z.string()),
  senderRepName: z.string().min(1).max(150),
  senderRepTitle: z.string().min(1).max(150),
  senderAuthNote: z.string().max(250).nullable(),
  receiverRepName: z.string().max(150).nullable(),
  receiverRepTitle: z.string().max(150).nullable(),
  receiverItContact: z.string().max(200).nullable(),
  customerSnapshot: CustomerLegalSnapshotSchema,
  keyDisplayMode: KeyDisplayModeEnum,
  copiesCount: z.number().int().min(1).max(10),
  bilingualMode: z.boolean(),
  itemsSnapshot: z.array(SnapshotLineItemSchema),
  licenseKeyIds: z.array(z.string().uuid()),
  docStatus: HandoverDocStatusEnum,
  revokedReason: z.string().max(500).nullable(),
  revokedAt: z.string().nullable(),
  replacesDocId: z.string().uuid().nullable(),
  createdBy: z.string().max(120).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type HandoverDocument = z.infer<typeof HandoverDocumentSchema>;

export const HandoverDocumentListItemSchema = z.object({
  doc: HandoverDocumentSchema,
  replacesDocNumber: z.string().nullable(),
  replacementDocNumber: z.string().nullable(),
  replacementVerificationCode: z.string().nullable(),
});
export type HandoverDocumentListItem = z.infer<typeof HandoverDocumentListItemSchema>;

export const CreateHandoverDocInputSchema = z.object({
  docType: HandoverDocTypeEnum,
  customerId: z.string().uuid("Vui lòng chọn khách hàng hợp lệ."),
  contractId: z
    .string()
    .uuid("Hợp đồng không hợp lệ.")
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  snapshotSource: z.enum(["selected_keys", "contract_items"]).default("selected_keys"),
  licenseKeyIds: z.array(z.string().uuid()).default([]),
  keyDisplayMode: KeyDisplayModeEnum.default("masked"),
  issuePlace: z.string().trim().min(1).max(100).default("Hà Nội"),
  issueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày ban hành phải có dạng YYYY-MM-DD."),
  legalBases: z.array(z.string().trim().min(1)).default([]),
  senderRepName: z.string().trim().min(2, "Vui lòng nhập họ tên đại diện Bên Giao.").max(150),
  senderRepTitle: z.string().trim().min(2, "Vui lòng nhập chức vụ đại diện Bên Giao.").max(150),
  senderAuthNote: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receiverRepName: z
    .string()
    .trim()
    .max(150)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receiverRepTitle: z
    .string()
    .trim()
    .max(150)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receiverItContact: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receiverAddressOverride: z
    .string()
    .trim()
    .max(400)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receiverPhoneOverride: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  copiesCount: z.coerce.number().int().min(1).max(10).default(4),
  bilingualMode: z.boolean().default(false),
  replacesDocId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .transform((v) => v ?? null),
});
export type CreateHandoverDocInput = z.infer<typeof CreateHandoverDocInputSchema>;

export const RevokeHandoverDocInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do thu hồi tối thiểu 3 ký tự.")
    .max(500, "Lý do thu hồi tối đa 500 ký tự."),
});
export type RevokeHandoverDocInput = z.infer<typeof RevokeHandoverDocInputSchema>;

/**
 * STRICT PUBLIC WHITELIST for `/api/public/verify/[code]` (`ZERO SECRET LEAK`):
 * NEVER includes `keyCode`, `keyDisplay`, `macAddress`, `pcName`, `endUserEmail`,
 * `endUserPhone`, `revokedReason`, or contract monetary values.
 */
export const PublicVerifyItemSchema = z.object({
  productName: z.string(),
  vendorName: z.string(),
  version: z.string().nullable(),
  quantity: z.number().int().positive(),
  validityLabel: z.string(),
});

export const PublicVerifyResponseSchema = z.object({
  docStatus: HandoverDocStatusEnum,
  docType: HandoverDocTypeEnum,
  docNumber: z.string(),
  verificationCode: z.string(),
  issuePlace: z.string(),
  issueDate: z.string(),
  companyName: z.string(),
  taxCode: z.string(),
  contractCode: z.string().nullable(),
  validitySummary: z.string(),
  items: z.array(PublicVerifyItemSchema),
  revokedAt: z.string().nullable(),
  replacementDocNumber: z.string().nullable(),
  replacementVerificationCode: z.string().nullable(),
});
export type PublicVerifyResponse = z.infer<typeof PublicVerifyResponseSchema>;

export interface CreateHandoverDocRecord extends Omit<
  HandoverDocument,
  "id" | "docNumber" | "createdAt" | "updatedAt"
> {
  issueYear: number;
}

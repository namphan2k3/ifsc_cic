import { z } from "zod";
import { ExpiryModeEnum } from "@/features/products/schema";

export const LicenseVendorStatusEnum = z.enum([
  "initialized",
  "activated",
  "expiring_soon",
  "expired",
  "revoked",
]);
export type LicenseVendorStatus = z.infer<typeof LicenseVendorStatusEnum>;

export const VENDOR_STATUS_LABELS: Record<LicenseVendorStatus, string> = {
  initialized: "Chờ kích hoạt hãng",
  activated: "Đang hiệu lực",
  expiring_soon: "Sắp hết hạn",
  expired: "Đã hết hạn",
  revoked: "Đã thu hồi",
};

export const LicenseUsageStatusEnum = z.enum(["unused", "in_use", "maintenance"]);
export type LicenseUsageStatus = z.infer<typeof LicenseUsageStatusEnum>;

export const USAGE_STATUS_LABELS: Record<LicenseUsageStatus, string> = {
  unused: "Chưa gán máy",
  in_use: "Đã gán máy",
  maintenance: "Bảo trì / Đổi máy",
};

export const LicenseKeySchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid(),
  contractId: z.string().uuid().nullable(),
  contractItemId: z.string().uuid().nullable(),
  isCicProvided: z.boolean().default(true),
  productId: z.string().uuid().nullable(),
  customProductName: z.string().max(200).nullable(),
  customVendorName: z.string().max(150).nullable(),
  customVendorContact: z.string().max(200).nullable(),
  keyCode: z.string().min(1).max(200),
  deliveryMethod: z.string().max(120).nullable(),
  licenseTypeLabel: z.string().max(120).nullable(),
  version: z.string().max(80).nullable(),
  warrantyInfo: z.string().max(300).nullable(),
  vendorStatus: LicenseVendorStatusEnum,
  issuedAt: z.string().nullable(),
  activatedAt: z.string().nullable(),
  expiredAt: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
  saleOwnerEmail: z.string().max(200).nullable(),
  adminNote: z.string().max(1000).nullable(),
  usageStatus: LicenseUsageStatusEnum,
  pcName: z.string().max(150).nullable(),
  macAddress: z.string().max(100).nullable(),
  endUserName: z.string().max(150).nullable(),
  endUserEmail: z.string().max(200).nullable(),
  endUserPhone: z.string().max(50).nullable(),
  department: z.string().max(150).nullable(),
  customerNote: z.string().max(500).nullable(),
  updatedByActor: z.string().max(120).nullable(),
  /** Server-only hash, stripped before returning to client in service layer. */
  checkinTokenHash: z.string().nullable().optional(),
  checkinExpiresAt: z.string().nullable(),
  checkinCompletedAt: z.string().nullable(),
  /** Mock/joined list of issued NĐ 30 document numbers referencing this key (`BR-3.2.5`). */
  linkedIssuedDocs: z.array(z.string()).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type LicenseKey = z.infer<typeof LicenseKeySchema>;

export const SafeLicenseKeySchema = LicenseKeySchema.omit({ checkinTokenHash: true });
export type SafeLicenseKey = z.infer<typeof SafeLicenseKeySchema>;

export const LicenseKeyListItemSchema = z.object({
  key: SafeLicenseKeySchema,
  companyName: z.string(),
  taxCode: z.string(),
  contractCode: z.string().nullable(),
  productCode: z.string(),
  productName: z.string(),
  vendorName: z.string(),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  sourcePoolId: z.string().uuid().nullable(),
  canReturnToPool: z.boolean(),
});
export type LicenseKeyListItem = z.infer<typeof LicenseKeyListItemSchema>;

export const IssueCustomerKeysInputSchema = z.object({
  sourceMode: z.enum(["fifo_pool", "manual_paste"]),
  customerId: z.string().uuid("Vui lòng chọn khách hàng hợp lệ."),
  contractId: z
    .string()
    .uuid("Hợp đồng không hợp lệ.")
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  contractItemId: z
    .string()
    .uuid("Dòng sản phẩm trên hợp đồng không hợp lệ.")
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  productId: z.string().uuid("Vui lòng chọn sản phẩm phần mềm hợp lệ."),
  version: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  licenseTypeLabel: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  quantity: z.coerce.number().int().min(1).max(500).optional(),
  rawText: z.string().max(100_000).optional().nullable(),
  issuedAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  expiredAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  warrantyInfo: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  adminNote: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});
export type IssueCustomerKeysInput = z.infer<typeof IssueCustomerKeysInputSchema>;

export const UpdateCustomerKeyInputSchema = z.object({
  vendorStatus: z
    .enum(["initialized", "activated", "expiring_soon", "expired"])
    .optional(),
  issuedAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  expiredAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  warrantyInfo: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  adminNote: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
});
export type UpdateCustomerKeyInput = z.infer<typeof UpdateCustomerKeyInputSchema>;

export const RevokeCustomerKeyInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do thu hồi tối thiểu 3 ký tự.")
    .max(500, "Lý do thu hồi tối đa 500 ký tự."),
  returnToPool: z.boolean().default(false),
});
export type RevokeCustomerKeyInput = z.infer<typeof RevokeCustomerKeyInputSchema>;

export interface CreateLicenseKeyEntry {
  customerId: string;
  contractId: string | null;
  contractItemId: string | null;
  isCicProvided: boolean;
  productId: string | null;
  keyCode: string;
  deliveryMethod: string | null;
  licenseTypeLabel: string | null;
  version: string | null;
  warrantyInfo: string | null;
  vendorStatus?: LicenseVendorStatus;
  issuedAt: string | null;
  expiredAt: string | null;
  saleOwnerEmail: string | null;
  adminNote: string | null;
  updatedByActor: string;
}

/**
 * Strict 8-field internal allocation patch allowed on CIC-provided keys (`BD-06`).
 * NEVER includes any CIC-owned fields (`keyCode`, `productId`, `contractId`, `expiredAt`, `vendorStatus`, `adminNote`).
 */
export interface PortalAllocationPatch {
  usageStatus?: LicenseUsageStatus;
  pcName?: string | null;
  macAddress?: string | null;
  endUserName?: string | null;
  endUserEmail?: string | null;
  endUserPhone?: string | null;
  department?: string | null;
  customerNote?: string | null;
}

/**
 * Full 8-field overwrite payload for atomic `/checkin/[token]` One-Time Burn (`BR-4.3.3` & `Section 7 #3`):
 * Every optional empty field MUST be written as `null` (never `COALESCE` keeping previous employee data!).
 */
export interface SelfCheckinOverwritePayload {
  pcName: string;
  macAddress: string | null;
  endUserName: string;
  endUserEmail: string | null;
  endUserPhone: string | null;
  department: string | null;
}

export interface InternalKeyCreateEntry {
  customProductName: string;
  customVendorName: string | null;
  customVendorContact: string | null;
  keyCode: string;
  version: string | null;
  licenseTypeLabel: string | null;
  issuedAt: string | null;
  expiredAt: string | null;
  usageStatus: LicenseUsageStatus;
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
  endUserEmail: string | null;
  endUserPhone: string | null;
  department: string | null;
  customerNote: string | null;
}

export interface InternalKeyUpdatePatch {
  customProductName?: string;
  customVendorName?: string | null;
  customVendorContact?: string | null;
  keyCode?: string;
  version?: string | null;
  licenseTypeLabel?: string | null;
  issuedAt?: string | null;
  expiredAt?: string | null;
  usageStatus?: LicenseUsageStatus;
  pcName?: string | null;
  macAddress?: string | null;
  endUserName?: string | null;
  endUserEmail?: string | null;
  endUserPhone?: string | null;
  department?: string | null;
  customerNote?: string | null;
}

export type AdminSupportKeySyncAction = "keep" | "set_maintenance" | "clear_to_unused";

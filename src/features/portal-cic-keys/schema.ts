import { z } from "zod";
import {
  LicenseUsageStatusEnum,
  type LicenseUsageStatus,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import type { ExpiryMode } from "@/features/products/schema";

const OptionalField = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null));

/**
 * Strict 8-field internal allocation update schema for `/portal/cic-keys` (`BD-06`).
 * Unknown/CIC-owned fields are stripped by Zod automatically.
 */
export const UpdatePortalAllocationInputSchema = z.object({
  usageStatus: LicenseUsageStatusEnum.optional(),
  pcName: OptionalField(150),
  macAddress: OptionalField(100),
  endUserName: OptionalField(150),
  endUserEmail: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v.toLowerCase() : null))
    .refine(
      (v) => v === undefined || v === null || z.string().email().safeParse(v).success,
      "Email người dùng cuối không đúng định dạng.",
    ),
  endUserPhone: OptionalField(50),
  department: OptionalField(150),
  customerNote: OptionalField(500),
  clearMachineInfo: z.boolean().optional(),
});
export type UpdatePortalAllocationInput = z.infer<
  typeof UpdatePortalAllocationInputSchema
>;

export const PortalAllocationImportInputSchema = z.object({
  rawText: z
    .string()
    .min(1, "Vui lòng tải file CSV hoặc dán dữ liệu phân bổ máy từ Excel.")
    .max(2_000_000, "Dữ liệu nhập vượt quá kích thước cho phép (tối đa 2MB)."),
});
export type PortalAllocationImportInput = z.infer<
  typeof PortalAllocationImportInputSchema
>;

export interface PortalCicKeyItem {
  id: string;
  keyCode: string;
  isRevokedLocked: boolean;
  contractCode: string | null;
  productId: string | null;
  productName: string;
  vendorName: string;
  version: string | null;
  licenseTypeLabel: string | null;
  deliveryMethod: string | null;
  warrantyInfo: string | null;
  issuedAt: string | null;
  activatedAt: string | null;
  expiredAt: string | null;
  expiryMode: ExpiryMode;
  effectiveStatus: LicenseVendorStatus;
  usageStatus: LicenseUsageStatus;
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
  endUserEmail: string | null;
  endUserPhone: string | null;
  department: string | null;
  customerNote: string | null;
  updatedByActor: string | null;
  updatedAt: string;
  installerUrl: string | null;
  guideUrl: string | null;
  deactivationNote: string | null;
  hasActiveCheckinLink: boolean;
  checkinExpiresAt: string | null;
  checkinCompletedAt: string | null;
}

export type PortalImportRowStatus =
  | "valid"
  | "duplicate_in_file"
  | "not_found_or_revoked"
  | "invalid_format";

export interface PortalImportPreviewRow {
  lineNumber: number;
  keyCode: string;
  matchedKeyId: string | null;
  productName: string | null;
  status: PortalImportRowStatus;
  message: string;
  usageStatus: LicenseUsageStatus | null;
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
  endUserEmail: string | null;
  endUserPhone: string | null;
  department: string | null;
  customerNote: string | null;
}

export interface PortalImportPreviewResult {
  totalRows: number;
  validCount: number;
  duplicateInFileCount: number;
  notFoundOrRevokedCount: number;
  invalidCount: number;
  rows: PortalImportPreviewRow[];
}

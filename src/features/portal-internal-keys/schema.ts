import { z } from "zod";
import {
  LicenseUsageStatusEnum,
  type LicenseUsageStatus,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";

const OptionalText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null));

const OptionalDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null))
  .refine(
    (v) =>
      v === undefined ||
      v === null ||
      /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(v),
    "Ngày phải có định dạng YYYY-MM-DD.",
  );

const OptionalEmail = z
  .string()
  .trim()
  .max(200)
  .optional()
  .nullable()
  .transform((v) =>
    v === undefined ? undefined : v && v.length > 0 ? v.toLowerCase() : null,
  )
  .refine(
    (v) => v === undefined || v === null || z.string().email().safeParse(v).success,
    "Email người dùng không đúng định dạng.",
  );

export const CreateInternalKeyInputSchema = z.object({
  customProductName: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên phần mềm.")
    .max(200, "Tên phần mềm tối đa 200 ký tự."),
  customVendorName: OptionalText(150),
  customVendorContact: OptionalText(200),
  keyCode: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập mã Key hoặc tài khoản kích hoạt.")
    .max(200, "Mã Key tối đa 200 ký tự."),
  version: OptionalText(80),
  licenseTypeLabel: OptionalText(120),
  issuedAt: OptionalDate,
  expiredAt: OptionalDate,
  usageStatus: LicenseUsageStatusEnum.optional(),
  pcName: OptionalText(150),
  macAddress: OptionalText(100),
  endUserName: OptionalText(150),
  endUserEmail: OptionalEmail,
  endUserPhone: OptionalText(50),
  department: OptionalText(150),
  customerNote: OptionalText(500),
});
export type CreateInternalKeyInput = z.infer<typeof CreateInternalKeyInputSchema>;

export const UpdateInternalKeyInputSchema = z.object({
  customProductName: z
    .string()
    .trim()
    .min(1, "Tên phần mềm không được để trống.")
    .max(200)
    .optional(),
  customVendorName: OptionalText(150),
  customVendorContact: OptionalText(200),
  keyCode: z
    .string()
    .trim()
    .min(1, "Mã Key không được để trống.")
    .max(200)
    .optional(),
  version: OptionalText(80),
  licenseTypeLabel: OptionalText(120),
  issuedAt: OptionalDate,
  expiredAt: OptionalDate,
  usageStatus: LicenseUsageStatusEnum.optional(),
  pcName: OptionalText(150),
  macAddress: OptionalText(100),
  endUserName: OptionalText(150),
  endUserEmail: OptionalEmail,
  endUserPhone: OptionalText(50),
  department: OptionalText(150),
  customerNote: OptionalText(500),
});
export type UpdateInternalKeyInput = z.infer<typeof UpdateInternalKeyInputSchema>;

export const InternalKeyImportInputSchema = z.object({
  rawText: z
    .string()
    .min(1, "Vui lòng tải file CSV hoặc dán dữ liệu phần mềm từ Excel.")
    .max(2_000_000, "Dữ liệu nhập vượt quá kích thước cho phép (tối đa 2MB)."),
});

export interface PortalInternalKeyItem {
  id: string;
  customProductName: string;
  customVendorName: string | null;
  customVendorContact: string | null;
  keyCode: string;
  version: string | null;
  licenseTypeLabel: string | null;
  issuedAt: string | null;
  expiredAt: string | null;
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
  /** Soft duplicate indicator when another internal key has the exact same `(UPPER(keyCode), UPPER(pcName))` (`BR-4.4.1`). */
  hasSoftDuplicateWarning: boolean;
}

export interface InternalKeyMutationResult {
  item: PortalInternalKeyItem;
  softDuplicateWarning: string | null;
}

export type InternalImportRowStatus = "valid" | "valid_soft_duplicate" | "invalid";

export interface InternalImportPreviewRow {
  lineNumber: number;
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
  status: InternalImportRowStatus;
  message: string;
}

export interface InternalImportPreviewResult {
  currentCount: number;
  quotaLimit: number;
  totalRows: number;
  validCount: number;
  softDuplicateCount: number;
  invalidCount: number;
  exceedsQuota: boolean;
  rows: InternalImportPreviewRow[];
}

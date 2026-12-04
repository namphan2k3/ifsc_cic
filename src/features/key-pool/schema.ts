import { z } from "zod";
import { ExpiryModeEnum } from "@/features/products/schema";

export const KeyPoolStatusEnum = z.enum(["in_stock", "allocated", "retired"]);
export type KeyPoolStatus = z.infer<typeof KeyPoolStatusEnum>;

export const KEY_POOL_STATUS_LABELS: Record<KeyPoolStatus, string> = {
  in_stock: "Trong kho",
  allocated: "Đã xuất cấp",
  retired: "Đã hủy kho",
};

export const KeyPoolVendorStatusEnum = z.enum([
  "initialized",
  "activated",
  "expired",
]);
export type KeyPoolVendorStatus = z.infer<typeof KeyPoolVendorStatusEnum>;

export const KeyPoolItemSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  keyCode: z.string().min(1).max(200),
  version: z.string().max(80).nullable(),
  licenseTypeLabel: z.string().max(120).nullable(),
  poolStatus: KeyPoolStatusEnum,
  vendorStatus: KeyPoolVendorStatusEnum,
  expiredAt: z.string().nullable(),
  allocatedLicenseKeyId: z.string().uuid().nullable(),
  allocatedAt: z.string().nullable(),
  importedBy: z.string().max(120).nullable(),
  note: z.string().max(500).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type KeyPoolItem = z.infer<typeof KeyPoolItemSchema>;

export const KeyPoolListItemSchema = z.object({
  item: KeyPoolItemSchema,
  productCode: z.string(),
  productName: z.string(),
  vendorName: z.string(),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  isMasked: z.boolean().default(false),
});
export type KeyPoolListItem = z.infer<typeof KeyPoolListItemSchema>;

export const KeyPoolPreviewRowStatusEnum = z.enum([
  "valid",
  "duplicate_in_batch",
  "duplicate_in_db",
  "invalid_format",
  "vietnamese_diacritics",
]);
export type KeyPoolPreviewRowStatus = z.infer<typeof KeyPoolPreviewRowStatusEnum>;

export const KeyPoolPreviewRowSchema = z.object({
  lineNumber: z.number().int().positive(),
  raw: z.string(),
  cleanedKeyCode: z.string(),
  status: KeyPoolPreviewRowStatusEnum,
  hadHiddenChars: z.boolean(),
  reason: z.string(),
});
export type KeyPoolPreviewRow = z.infer<typeof KeyPoolPreviewRowSchema>;

export const KeyPoolSmartPasteInputSchema = z.object({
  productId: z.string().uuid("Vui lòng chọn sản phẩm phần mềm hợp lệ."),
  version: z
    .string()
    .trim()
    .max(80, "Phiên bản tối đa 80 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  licenseTypeLabel: z
    .string()
    .trim()
    .max(120, "Kiểu bản quyền tối đa 120 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  expiredAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  note: z
    .string()
    .trim()
    .max(500, "Ghi chú tối đa 500 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  rawText: z
    .string()
    .min(1, "Vui lòng dán ít nhất 1 mã License Key.")
    .max(200_000, "Nội dung dán vượt quá giới hạn 200KB mỗi lần."),
});
export type KeyPoolSmartPasteInput = z.infer<typeof KeyPoolSmartPasteInputSchema>;

export const KeyPoolPreviewResultSchema = z.object({
  totalNonEmptyLines: z.number().int().nonnegative(),
  validCount: z.number().int().nonnegative(),
  duplicateInBatchCount: z.number().int().nonnegative(),
  duplicateInDbCount: z.number().int().nonnegative(),
  warningOrInvalidCount: z.number().int().nonnegative(),
  rows: z.array(KeyPoolPreviewRowSchema),
});
export type KeyPoolPreviewResult = z.infer<typeof KeyPoolPreviewResultSchema>;

export const UpdateKeyPoolItemSchema = z.object({
  action: z.enum(["update_note", "retire"]),
  note: z
    .string()
    .trim()
    .max(500, "Ghi chú tối đa 500 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});
export type UpdateKeyPoolItemInput = z.infer<typeof UpdateKeyPoolItemSchema>;

const OptionalNullableTrimmed = (maxLen: number, label: string) =>
  z
    .union([z.string().trim().max(maxLen, `${label} tối đa ${maxLen} ký tự.`), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v.length === 0) return null;
      return v;
    });

export const BulkUpdateKeyPoolSchema = z
  .object({
    ids: z
      .array(z.string().uuid("ID bản ghi Kho Key không hợp lệ."))
      .min(1, "Vui lòng chọn ít nhất 1 Key trong kho.")
      .max(500, "Mỗi lần cập nhật hàng loạt tối đa 500 Key."),
    productId: z.string().uuid("Sản phẩm phần mềm không hợp lệ.").optional(),
    version: OptionalNullableTrimmed(80, "Phiên bản"),
    licenseTypeLabel: OptionalNullableTrimmed(120, "Kiểu bản quyền"),
    expiredAt: OptionalNullableTrimmed(40, "Hạn dự trữ"),
    note: OptionalNullableTrimmed(500, "Ghi chú"),
  })
  .refine(
    (data) =>
      data.productId !== undefined ||
      data.version !== undefined ||
      data.licenseTypeLabel !== undefined ||
      data.expiredAt !== undefined ||
      data.note !== undefined,
    { message: "Vui lòng chọn ít nhất 1 thông tin cần cập nhật hàng loạt." },
  );
export type BulkUpdateKeyPoolInput = z.infer<typeof BulkUpdateKeyPoolSchema>;

export interface KeyPoolBulkUpdatePatch {
  productId?: string;
  version?: string | null;
  licenseTypeLabel?: string | null;
  expiredAt?: string | null;
  note?: string | null;
}

export const BulkRetireKeyPoolSchema = z.object({
  ids: z
    .array(z.string().uuid("ID bản ghi Kho Key không hợp lệ."))
    .min(1, "Vui lòng chọn ít nhất 1 Key trong kho để hủy.")
    .max(500, "Mỗi lần hủy hàng loạt tối đa 500 Key."),
  reason: z
    .string()
    .trim()
    .max(500, "Lý do hủy tối đa 500 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});
export type BulkRetireKeyPoolInput = z.infer<typeof BulkRetireKeyPoolSchema>;

export interface KeyPoolBatchInsertEntry {
  productId: string;
  keyCode: string;
  version: string | null;
  licenseTypeLabel: string | null;
  expiredAt: string | null;
  importedBy: string;
  note: string | null;
}

export interface KeyPoolFifoRequest {
  productId: string;
  quantity: number;
  version?: string | null;
  licenseTypeLabel?: string | null;
}

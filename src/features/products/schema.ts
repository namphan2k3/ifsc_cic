import { z } from "zod";

export const LicenseModelEnum = z.enum([
  "standalone",
  "network",
  "named_user",
  "dongle",
  "file_license",
]);

export const ExpiryModeEnum = z.enum([
  "vendor_api",
  "fixed_months",
  "perpetual",
]);

export const ProductStatusEnum = z.enum(["active", "inactive"]);

const SafeHttpsUrlSchema = z
  .string()
  .trim()
  .url("Đường dẫn phải là URL hợp lệ.")
  .refine((val) => val.startsWith("https://"), {
    message: "Đường dẫn tải bộ cài / hướng dẫn bắt buộc sử dụng giao thức https:// an toàn.",
  });

export const ProductSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  vendorName: z.string().min(1).max(120),
  version: z.string().nullable().default(null),
  licenseModel: LicenseModelEnum.default("standalone"),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  defaultDurationMonths: z.number().int().positive().nullable().default(null),
  unitLabel: z.string().min(1).default("Bộ"),
  installerUrl: SafeHttpsUrlSchema.nullable().default(null),
  guideUrl: SafeHttpsUrlSchema.nullable().default(null),
  deactivationNote: z.string().nullable().default(null),
  status: ProductStatusEnum.default("active"),
  erpProductId: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreateProductInputSchema = z.object({
  code: z.string().trim().min(1, "Mã sản phẩm không được để trống.").max(80),
  name: z.string().trim().min(1, "Tên phần mềm không được để trống.").max(200),
  vendorName: z.string().trim().min(1, "Hãng sản xuất không được để trống.").max(120),
  version: z.string().trim().nullable().optional(),
  licenseModel: LicenseModelEnum.default("standalone"),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  defaultDurationMonths: z.number().int().positive().nullable().optional(),
  unitLabel: z.string().trim().min(1).default("Bộ"),
  installerUrl: SafeHttpsUrlSchema.nullable().optional(),
  guideUrl: SafeHttpsUrlSchema.nullable().optional(),
  deactivationNote: z.string().trim().nullable().optional(),
  status: ProductStatusEnum.default("active"),
  erpProductId: z.string().trim().nullable().optional(),
  note: z.string().trim().nullable().optional(),
});

export type LicenseModel = z.infer<typeof LicenseModelEnum>;
export type ExpiryMode = z.infer<typeof ExpiryModeEnum>;
export type ProductStatus = z.infer<typeof ProductStatusEnum>;
export type Product = z.infer<typeof ProductSchema>;
export type CreateProductInput = z.infer<typeof CreateProductInputSchema>;

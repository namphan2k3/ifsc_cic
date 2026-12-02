import { z } from "zod";
import { DataOriginEnum } from "@/features/customers/schema";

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
    message:
      "Đường dẫn tải bộ cài / hướng dẫn bắt buộc sử dụng giao thức https:// an toàn.",
  });

const OptionalHttpsUrlSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  SafeHttpsUrlSchema.nullable().optional(),
);

const ProductCodeSchema = z
  .string()
  .trim()
  .min(1, "Mã sản phẩm (SKU) không được để trống.")
  .max(80, "Mã sản phẩm tối đa 80 ký tự.")
  .regex(
    /^[A-Za-z0-9._-]+$/,
    "Mã sản phẩm (SKU) chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.",
  )
  .transform((val) => val.toUpperCase());

export const ProductSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  vendorName: z.string().min(1).max(120),
  categoryName: z.string().nullable().default(null),
  version: z.string().nullable().default(null),
  licenseModel: LicenseModelEnum.default("standalone"),
  deliveryMethod: z.string().nullable().default(null),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  defaultDurationMonths: z.number().int().positive().nullable().default(null),
  unitLabel: z.string().min(1).default("Bộ"),
  installerUrl: SafeHttpsUrlSchema.nullable().default(null),
  guideUrl: SafeHttpsUrlSchema.nullable().default(null),
  deactivationNote: z.string().nullable().default(null),
  status: ProductStatusEnum.default("active"),
  dataOrigin: DataOriginEnum.default("manual"),
  erpProductId: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreateProductInputSchema = z.object({
  code: ProductCodeSchema,
  name: z.string().trim().min(1, "Tên phần mềm không được để trống.").max(200),
  vendorName: z.string().trim().min(1, "Hãng sản xuất không được để trống.").max(120),
  categoryName: z.string().trim().nullable().optional(),
  version: z.string().trim().nullable().optional(),
  licenseModel: LicenseModelEnum.default("standalone"),
  deliveryMethod: z.string().trim().nullable().optional(),
  expiryMode: ExpiryModeEnum.default("fixed_months"),
  defaultDurationMonths: z.number().int().positive().nullable().optional(),
  unitLabel: z.string().trim().min(1).default("Bộ"),
  installerUrl: OptionalHttpsUrlSchema,
  guideUrl: OptionalHttpsUrlSchema,
  deactivationNote: z.string().trim().nullable().optional(),
  status: ProductStatusEnum.default("active"),
  dataOrigin: DataOriginEnum.default("manual"),
  erpProductId: z.string().trim().nullable().optional(),
  note: z.string().trim().nullable().optional(),
});

export const UpdateProductInputSchema = z.object({
  code: ProductCodeSchema.optional(),
  name: z.string().trim().min(1, "Tên phần mềm không được để trống.").max(200).optional(),
  vendorName: z.string().trim().min(1, "Hãng sản xuất không được để trống.").max(120).optional(),
  categoryName: z.string().trim().nullable().optional(),
  version: z.string().trim().nullable().optional(),
  licenseModel: LicenseModelEnum.optional(),
  deliveryMethod: z.string().trim().nullable().optional(),
  expiryMode: ExpiryModeEnum.optional(),
  defaultDurationMonths: z.number().int().positive().nullable().optional(),
  unitLabel: z.string().trim().min(1).optional(),
  installerUrl: OptionalHttpsUrlSchema,
  guideUrl: OptionalHttpsUrlSchema,
  deactivationNote: z.string().trim().nullable().optional(),
  status: ProductStatusEnum.optional(),
  erpProductId: z.string().trim().nullable().optional(),
  note: z.string().trim().nullable().optional(),
});

export type LicenseModel = z.infer<typeof LicenseModelEnum>;
export type ExpiryMode = z.infer<typeof ExpiryModeEnum>;
export type ProductStatus = z.infer<typeof ProductStatusEnum>;
export type Product = z.infer<typeof ProductSchema>;
export type CreateProductInput = z.input<typeof CreateProductInputSchema>;
export type ParsedCreateProductInput = z.infer<typeof CreateProductInputSchema>;
export type UpdateProductInput = z.infer<typeof UpdateProductInputSchema>;

export const LICENSE_MODEL_LABELS: Record<LicenseModel, string> = {
  standalone: "Bản quyền Đơn (Standalone)",
  network: "Bản quyền Mạng (Network)",
  named_user: "Theo tài khoản (Named User)",
  dongle: "Khóa cứng USB Dongle",
  file_license: "Tệp bản quyền (File License)",
};

export const EXPIRY_MODE_LABELS: Record<ExpiryMode, string> = {
  vendor_api: "Chờ kích hoạt / OpenAPI hãng",
  fixed_months: "Thuê bao chạy hạn ngay",
  perpetual: "Bản quyền vĩnh viễn",
};

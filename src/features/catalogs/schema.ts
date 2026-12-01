import { z } from "zod";

export const CatalogTypeEnum = z.enum([
  "vendor",
  "software_category",
  "license_type",
  "duration_preset",
  "delivery_method",
]);

export const CatalogMetaSchema = z
  .object({
    note: z.string().trim().max(300).optional(),
    months: z.number().int().positive().nullable().optional(),
  })
  .passthrough();

export const CatalogItemSchema = z.object({
  id: z.string().uuid(),
  catalogType: CatalogTypeEnum,
  code: z.string().min(1).max(60),
  name: z.string().min(1).max(160),
  metaJson: CatalogMetaSchema.default({}),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreateCatalogItemInputSchema = z.object({
  catalogType: CatalogTypeEnum,
  code: z
    .string()
    .trim()
    .min(1, "Mã danh mục không được để trống.")
    .max(60, "Mã danh mục tối đa 60 ký tự.")
    .regex(/^[A-Za-z0-9_-]+$/, "Mã danh mục chỉ gồm chữ không dấu, số, gạch dưới hoặc gạch ngang.")
    .transform((val) => val.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(1, "Tên hiển thị không được để trống.")
    .max(160, "Tên hiển thị tối đa 160 ký tự."),
  metaJson: CatalogMetaSchema.default({}),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const UpdateCatalogItemInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Mã danh mục không được để trống.")
    .max(60, "Mã danh mục tối đa 60 ký tự.")
    .regex(/^[A-Za-z0-9_-]+$/, "Mã danh mục chỉ gồm chữ không dấu, số, gạch dưới hoặc gạch ngang.")
    .transform((val) => val.toUpperCase())
    .optional(),
  name: z
    .string()
    .trim()
    .min(1, "Tên hiển thị không được để trống.")
    .max(160, "Tên hiển thị tối đa 160 ký tự.")
    .optional(),
  metaJson: CatalogMetaSchema.optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

export type CatalogType = z.infer<typeof CatalogTypeEnum>;
export type CatalogMeta = z.infer<typeof CatalogMetaSchema>;
export type CatalogItem = z.infer<typeof CatalogItemSchema>;
export type CreateCatalogItemInput = z.infer<typeof CreateCatalogItemInputSchema>;
export type UpdateCatalogItemInput = z.infer<typeof UpdateCatalogItemInputSchema>;

export const CATALOG_TYPE_LABELS: Record<CatalogType, string> = {
  vendor: "Hãng phần mềm",
  software_category: "Loại phần mềm",
  license_type: "Kiểu License",
  duration_preset: "Thời hạn bản quyền",
  delivery_method: "Hình thức chuyển giao",
};

import { z } from "zod";

export const EntityTypeEnum = z.enum([
  "enterprise",
  "state_agency",
  "individual",
]);

export const CompanyRoleEnum = z.enum(["customer", "reseller", "both"]);

export const DataOriginEnum = z.enum(["manual", "excel_import", "erp_sync"]);

export const CustomerSchema = z.object({
  id: z.string().uuid(),
  taxCode: z.string().min(3).max(40),
  entityType: EntityTypeEnum.default("enterprise"),
  companyName: z.string().min(2).max(250),
  shortName: z.string().nullable().default(null),
  companyRole: CompanyRoleEnum.default("customer"),
  province: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  representativeName: z.string().nullable().default(null),
  representativeTitle: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  website: z.string().nullable().default(null),
  leadUnit: z.string().nullable().default(null),
  saleOwnerName: z.string().nullable().default(null),
  saleOwnerEmail: z.string().nullable().default(null),
  dataOrigin: DataOriginEnum.default("manual"),
  erpCompanyId: z.string().nullable().default(null),
  erpSyncedAt: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreateCustomerInputSchema = z.object({
  taxCode: z.string().trim().min(3, "Mã số thuế / Mã định danh không được để trống.").max(40),
  entityType: EntityTypeEnum.default("enterprise"),
  companyName: z.string().trim().min(2, "Tên pháp nhân khách hàng không được để trống.").max(250),
  shortName: z.string().trim().nullable().optional(),
  companyRole: CompanyRoleEnum.default("customer"),
  province: z.string().trim().nullable().optional(),
  address: z.string().trim().nullable().optional(),
  representativeName: z.string().trim().nullable().optional(),
  representativeTitle: z.string().trim().nullable().optional(),
  phone: z.string().trim().nullable().optional(),
  email: z.string().trim().email("Email không hợp lệ.").nullable().optional(),
  website: z.string().trim().nullable().optional(),
  leadUnit: z.string().trim().nullable().optional(),
  saleOwnerName: z.string().trim().nullable().optional(),
  saleOwnerEmail: z.string().trim().email("Email Sale không hợp lệ.").nullable().optional(),
  note: z.string().trim().nullable().optional(),
});

export type EntityType = z.infer<typeof EntityTypeEnum>;
export type CompanyRole = z.infer<typeof CompanyRoleEnum>;
export type Customer = z.infer<typeof CustomerSchema>;
export type CreateCustomerInput = z.infer<typeof CreateCustomerInputSchema>;

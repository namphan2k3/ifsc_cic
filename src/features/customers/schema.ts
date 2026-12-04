import { z } from "zod";

export const EntityTypeEnum = z.enum([
  "enterprise",
  "state_agency",
  "individual",
]);

export const CompanyRoleEnum = z.enum(["customer", "reseller", "both"]);

export const DataOriginEnum = z.enum(["manual", "excel_import", "erp_sync"]);

const OptionalEmailSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z.string().trim().email("Email không hợp lệ.").nullable().optional(),
);

const OptionalTextSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z.string().trim().nullable().optional(),
);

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
  shortName: OptionalTextSchema,
  companyRole: CompanyRoleEnum.default("customer"),
  province: OptionalTextSchema,
  address: OptionalTextSchema,
  representativeName: OptionalTextSchema,
  representativeTitle: OptionalTextSchema,
  phone: OptionalTextSchema,
  email: OptionalEmailSchema,
  website: OptionalTextSchema,
  leadUnit: OptionalTextSchema,
  saleOwnerName: OptionalTextSchema,
  saleOwnerEmail: OptionalEmailSchema,
  note: OptionalTextSchema,
});

export const UpdateCustomerInputSchema = z.object({
  taxCode: z.string().trim().min(3, "Mã số thuế / Mã định danh không được để trống.").max(40).optional(),
  entityType: EntityTypeEnum.optional(),
  companyName: z.string().trim().min(2, "Tên pháp nhân khách hàng không được để trống.").max(250).optional(),
  shortName: OptionalTextSchema,
  companyRole: CompanyRoleEnum.optional(),
  province: OptionalTextSchema,
  address: OptionalTextSchema,
  representativeName: OptionalTextSchema,
  representativeTitle: OptionalTextSchema,
  phone: OptionalTextSchema,
  email: OptionalEmailSchema,
  website: OptionalTextSchema,
  leadUnit: OptionalTextSchema,
  saleOwnerName: OptionalTextSchema,
  saleOwnerEmail: OptionalEmailSchema,
  note: OptionalTextSchema,
});

export type EntityType = z.infer<typeof EntityTypeEnum>;
export type CompanyRole = z.infer<typeof CompanyRoleEnum>;
export type Customer = z.infer<typeof CustomerSchema>;
export type CreateCustomerInput = z.input<typeof CreateCustomerInputSchema>;
export type ParsedCreateCustomerInput = z.infer<typeof CreateCustomerInputSchema>;
export type UpdateCustomerInput = z.infer<typeof UpdateCustomerInputSchema>;

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  enterprise: "Doanh nghiệp",
  state_agency: "Cơ quan Nhà nước",
  individual: "Cá nhân",
};

export interface TaxCodeLookupResult {
  found: boolean;
  fallback: boolean;
  taxCode: string;
  latencyMs: number;
  message: string;
  provider?: string;
  data?: {
    companyName: string;
    shortName: string | null;
    address: string | null;
    province: string | null;
    taxDepartment?: string | null;
    taxStatus?: string | null;
    isTaxActive?: boolean | null;
  };
}

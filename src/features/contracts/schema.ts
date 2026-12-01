import { z } from "zod";
import { DataOriginEnum } from "@/features/customers/schema";

export const ContractStatusEnum = z.enum([
  "draft",
  "active",
  "completed",
  "cancelled",
]);

const OptionalText = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z.string().trim().nullable().optional(),
);

const OptionalEmail = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z.string().trim().email("Email Sale không hợp lệ.").nullable().optional(),
);

export const ContractItemSchema = z.object({
  id: z.string().uuid(),
  contractId: z.string().uuid(),
  productId: z.string().uuid().nullable().default(null),
  productNameSnapshot: z.string().min(1).max(200),
  vendorSupplier: z.string().nullable().default(null),
  deliveryMethod: z.string().nullable().default(null),
  version: z.string().nullable().default(null),
  licenseDurationLabel: z.string().nullable().default(null),
  warrantyInfo: z.string().nullable().default(null),
  quantity: z.number().int().positive(),
  issuedCount: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
});

export const ContractSchema = z.object({
  id: z.string().uuid(),
  contractCode: z.string().min(2).max(100),
  customerId: z.string().uuid(),
  buyerCustomerId: z.string().uuid().nullable().default(null),
  signedDate: z.string().nullable().default(null),
  contractStatus: ContractStatusEnum.default("active"),
  leadUnit: z.string().nullable().default(null),
  saleOwnerName: z.string().nullable().default(null),
  saleOwnerEmail: z.string().nullable().default(null),
  dataOrigin: DataOriginEnum.default("manual"),
  erpContractId: z.string().nullable().default(null),
  erpSyncedAt: z.string().nullable().default(null),
  erpRawSnapshot: z.record(z.unknown()).nullable().default(null),
  note: z.string().nullable().default(null),
  items: z.array(ContractItemSchema).default([]),
  docsCount: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ContractItemInputSchema = z.object({
  id: z.string().uuid().optional(),
  productId: z.string().uuid("Vui lòng chọn sản phẩm hợp lệ.").nullable().optional(),
  productNameSnapshot: z
    .string()
    .trim()
    .min(1, "Tên sản phẩm trên hợp đồng không được để trống.")
    .max(200),
  vendorSupplier: OptionalText,
  deliveryMethod: OptionalText,
  version: OptionalText,
  licenseDurationLabel: OptionalText,
  warrantyInfo: OptionalText,
  quantity: z
    .number()
    .int("Số lượng Key phải là số nguyên.")
    .min(1, "Số lượng Key mua phải tối thiểu là 1."),
});

export const CreateContractInputSchema = z.object({
  contractCode: z
    .string()
    .trim()
    .min(2, "Số Hợp đồng / Đợt cấp không được để trống.")
    .max(100),
  customerId: z.string().uuid("Vui lòng chọn đơn vị khách hàng."),
  signedDate: OptionalText,
  contractStatus: ContractStatusEnum.default("active"),
  leadUnit: OptionalText,
  saleOwnerName: OptionalText,
  saleOwnerEmail: OptionalEmail,
  note: OptionalText,
  items: z
    .array(ContractItemInputSchema)
    .min(1, "Hợp đồng bắt buộc có ít nhất 01 dòng sản phẩm."),
});

export const UpdateContractInputSchema = z.object({
  contractCode: z
    .string()
    .trim()
    .min(2, "Số Hợp đồng / Đợt cấp không được để trống.")
    .max(100)
    .optional(),
  customerId: z.string().uuid("Vui lòng chọn đơn vị khách hàng.").optional(),
  signedDate: OptionalText,
  contractStatus: ContractStatusEnum.optional(),
  leadUnit: OptionalText,
  saleOwnerName: OptionalText,
  saleOwnerEmail: OptionalEmail,
  note: OptionalText,
  items: z
    .array(ContractItemInputSchema)
    .min(1, "Hợp đồng bắt buộc có ít nhất 01 dòng sản phẩm.")
    .optional(),
});

export type ContractStatus = z.infer<typeof ContractStatusEnum>;
export type ContractItem = z.infer<typeof ContractItemSchema>;
export type Contract = z.infer<typeof ContractSchema>;
export type ContractItemInput = z.input<typeof ContractItemInputSchema>;
export type ParsedCreateContractInput = z.infer<typeof CreateContractInputSchema>;
export type UpdateContractInput = z.infer<typeof UpdateContractInputSchema>;

export interface ContractListItem {
  contract: Contract;
  companyName: string;
  taxCode: string;
  totalQuantity: number;
  totalIssued: number;
  hasOverIssuedItem: boolean;
}

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  draft: "Nháp",
  active: "Đang cấp",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

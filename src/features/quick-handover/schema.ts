import { z } from "zod";
import { EntityTypeEnum } from "@/features/customers/schema";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import type { HandoverDocumentListItem } from "@/features/handover-documents/schema";

const OptionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

export const QuickHandoverNewCustomerSchema = z.object({
  entityType: EntityTypeEnum.default("enterprise"),
  taxCode: z.string().trim().min(7, "Mã số thuế / Mã định danh tối thiểu 7 ký tự"),
  companyName: z.string().trim().min(2, "Vui lòng nhập tên pháp nhân đầy đủ"),
  shortName: OptionalTrimmedString,
  address: OptionalTrimmedString,
  province: OptionalTrimmedString,
  representativeName: OptionalTrimmedString,
  representativeTitle: OptionalTrimmedString,
  phone: OptionalTrimmedString,
  email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine(
      (v) => v === null || z.string().email().safeParse(v).success,
      "Email đơn vị không đúng định dạng",
    ),
  leadUnit: OptionalTrimmedString,
  saleOwnerName: OptionalTrimmedString,
  saleOwnerEmail: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine(
      (v) => v === null || z.string().email().safeParse(v).success,
      "Email Sale phụ trách không đúng định dạng",
    ),
});

export const QuickHandoverNewContractSchema = z.object({
  contractCode: z.string().trim().min(3, "Vui lòng nhập Số Hợp đồng / Đợt cấp"),
  signedDate: OptionalTrimmedString,
  leadUnit: OptionalTrimmedString,
  saleOwnerName: OptionalTrimmedString,
  saleOwnerEmail: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine(
      (v) => v === null || z.string().email().safeParse(v).success,
      "Email Sale phụ trách không đúng định dạng",
    ),
  warrantyInfo: OptionalTrimmedString,
});

export const QuickHandoverInputSchema = z
  .object({
    customerMode: z.enum(["existing", "new"]).default("existing"),
    customerId: z.string().uuid().optional().nullable(),
    newCustomer: QuickHandoverNewCustomerSchema.optional().nullable(),

    contractMode: z.enum(["existing", "new"]).default("existing"),
    contractId: z.string().uuid().optional().nullable(),
    contractItemId: z.string().uuid().optional().nullable(),
    newContract: QuickHandoverNewContractSchema.optional().nullable(),

    productId: z.string().uuid("Vui lòng chọn sản phẩm phần mềm"),
    version: OptionalTrimmedString,
    licenseTypeLabel: OptionalTrimmedString,
    sourceMode: z.enum(["fifo_pool", "manual_paste"]).default("fifo_pool"),
    quantity: z.coerce.number().int().min(1).max(500).optional(),
    rawText: z.string().optional(),
    issuedAt: OptionalTrimmedString,
    expiredAt: OptionalTrimmedString,
    adminNote: OptionalTrimmedString,

    enablePortal: z.boolean().default(true),
    portalContactEmail: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null)),
    portalContactName: OptionalTrimmedString,
    portalContactPhone: OptionalTrimmedString,
    portalContactPosition: OptionalTrimmedString,

    issueHandoverDoc: z.boolean().default(true),
    keyDisplayMode: z.enum(["masked", "full"]).default("masked"),
    docIssuePlace: OptionalTrimmedString,
    cicRepresentativeName: OptionalTrimmedString,
    cicRepresentativeTitle: OptionalTrimmedString,
    customerRepresentativeName: OptionalTrimmedString,
    customerRepresentativeTitle: OptionalTrimmedString,
    copiesCount: z.coerce.number().int().min(1).max(20).optional().default(4),

    sendNotificationEmail: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.customerMode === "existing" && !data.customerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerId"],
        message: "Vui lòng chọn khách hàng nhận bản quyền.",
      });
    }
    if (data.customerMode === "new" && !data.newCustomer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newCustomer"],
        message: "Vui lòng nhập đầy đủ thông tin khách hàng mới.",
      });
    }
    if (data.contractMode === "existing") {
      if (data.customerMode === "new") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["contractMode"],
          message: "Khi tạo khách hàng mới, vui lòng bật chế độ tạo Hợp đồng mới.",
        });
      } else if (!data.contractId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["contractId"],
          message: "Vui lòng chọn Hợp đồng / Đợt cấp hoặc bấm Tạo HĐ mới.",
        });
      }
    }
    if (data.contractMode === "new" && !data.newContract) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newContract"],
        message: "Vui lòng nhập thông tin Hợp đồng mới.",
      });
    }
    if (data.sourceMode === "fifo_pool" && (!data.quantity || data.quantity < 1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: "Vui lòng nhập số lượng Key cần rút từ Kho (>= 1).",
      });
    }
    if (data.sourceMode === "manual_paste" && (!data.rawText || !data.rawText.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rawText"],
        message: "Vui lòng dán ít nhất 1 mã License Key.",
      });
    }
    if (data.enablePortal) {
      if (
        !data.portalContactEmail ||
        !z.string().email().safeParse(data.portalContactEmail).success
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["portalContactEmail"],
          message: "Vui lòng nhập Email đầu mối IT hợp lệ để bật/gắn Cổng Khách hàng.",
        });
      }
    }
  });

export type QuickHandoverInput = z.infer<typeof QuickHandoverInputSchema>;

export type PortalHandoverAction =
  | "skipped"
  | "created_new"
  | "preserved_existing"
  | "reactivated_existing";

export interface QuickHandoverResult {
  customer: Customer;
  customerCreated: boolean;
  contract: ContractListItem;
  contractCreated: boolean;
  issuedKeys: LicenseKeyListItem[];
  portalAction: PortalHandoverAction;
  portalContact: {
    id: string;
    fullName: string;
    email: string;
    canLogin: boolean;
    isActive: boolean;
  } | null;
  portalPasswordPreserved: boolean;
  portalActivationPreviewToken?: string;
  handoverDoc: HandoverDocumentListItem | null;
  emailQueue: {
    queued: boolean;
    recipient: string | null;
    templateType: "welcome_handover" | "additional_handover" | null;
    message: string;
  };
}

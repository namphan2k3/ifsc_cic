import { z } from "zod";
import type { Customer } from "@/features/customers/schema";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import type { LicenseVendorStatus } from "@/features/license-keys/schema";

const OptionalTrimmed = z
  .string()
  .trim()
  .max(150)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

export const UpdatePortalProfileInputSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Họ và tên tối thiểu 2 ký tự.")
    .max(120, "Họ và tên tối đa 120 ký tự."),
  position: OptionalTrimmed,
  phone: z
    .string()
    .trim()
    .max(40, "Số điện thoại tối đa 40 ký tự.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});
export type UpdatePortalProfileInput = z.infer<typeof UpdatePortalProfileInputSchema>;

export const ChangePortalPasswordInputSchema = z
  .object({
    currentPassword: z.string().optional().nullable(),
    newPassword: z
      .string()
      .min(8, "Mật khẩu mới cần tối thiểu 8 ký tự.")
      .max(128, "Mật khẩu mới tối đa 128 ký tự."),
    confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu mới."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận không khớp.",
  });
export type ChangePortalPasswordInput = z.infer<typeof ChangePortalPasswordInputSchema>;

export interface PortalOverviewKeySummary {
  id: string;
  keyCode: string;
  productName: string;
  contractCode: string | null;
  expiredAt: string | null;
  daysRemaining: number | null;
  effectiveStatus: LicenseVendorStatus;
  pcName: string | null;
  endUserName: string | null;
}

export interface PortalDownloadHubItem {
  productId: string;
  productName: string;
  vendorName: string;
  version: string | null;
  keyCount: number;
  installerUrl: string | null;
  guideUrl: string | null;
  deactivationNote: string | null;
}

export interface PortalHandoverDocSummary {
  id: string;
  docType: "handover_minute" | "usage_certificate";
  docNumber: string;
  verificationCode: string;
  contractCode: string | null;
  issueDate: string;
}

export interface PortalOverviewData {
  customer: Customer;
  kpis: {
    activeKeysCount: number;
    unassignedKeysCount: number;
    expiringSoonCount: number;
    openSupportCount: number;
    activeContractsCount: number;
  };
  expiringOrExpiredKeys: PortalOverviewKeySummary[];
  unassignedKeys: PortalOverviewKeySummary[];
  downloadHub: PortalDownloadHubItem[];
  handoverDocs: PortalHandoverDocSummary[];
}

export interface PortalProfileViewData {
  customer: Customer;
  contact: CustomerContact;
  hasPasswordSet: boolean;
  linkedCompanyCount: number;
}

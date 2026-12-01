import { z } from "zod";
import { DataOriginEnum } from "@/features/customers/schema";

export const CustomerContactSchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid(),
  fullName: z.string().min(1).max(160),
  position: z.string().nullable().default(null),
  email: z.string().email(),
  phone: z.string().nullable().default(null),
  canLogin: z.boolean().default(false),
  isActive: z.boolean().default(true),
  username: z.string().nullable().default(null),
  dataOrigin: DataOriginEnum.default("manual"),
  erpContactId: z.string().nullable().default(null),
  lastLoginAt: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PortalPasswordLoginSchema = z.object({
  identifier: z.string().trim().min(1, "Vui lòng nhập Email hoặc Tên đăng nhập."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
  customerId: z.string().uuid().optional(),
});

export const PortalOtpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email("Địa chỉ email không hợp lệ."),
});

export const PortalOtpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email("Địa chỉ email không hợp lệ."),
  otpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Mã xác thực OTP phải gồm đúng 6 chữ số."),
  customerId: z.string().uuid().optional(),
});

export const PortalForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Địa chỉ email không hợp lệ."),
});

export const PortalResetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Mã khôi phục mật khẩu không hợp lệ."),
  newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự."),
});

const OptionalTrimmedText = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z.string().trim().nullable().optional(),
);

export const CreatePortalAccountInputSchema = z.object({
  customerId: z.string().uuid("Vui lòng chọn đơn vị khách hàng hợp lệ."),
  fullName: z
    .string()
    .trim()
    .min(2, "Họ tên đầu mối IT tối thiểu 2 ký tự.")
    .max(160),
  position: OptionalTrimmedText,
  email: z.string().trim().toLowerCase().email("Địa chỉ email đăng nhập không hợp lệ."),
  phone: OptionalTrimmedText,
  username: OptionalTrimmedText,
  canLogin: z.boolean().default(true),
  isActive: z.boolean().default(true),
  initialPassword: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.string().min(8, "Mật khẩu ban đầu tối thiểu 8 ký tự.").optional(),
  ),
  note: OptionalTrimmedText,
});

export const UpdatePortalAccountInputSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Họ tên đầu mối IT tối thiểu 2 ký tự.")
    .max(160)
    .optional(),
  position: OptionalTrimmedText,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Địa chỉ email đăng nhập không hợp lệ.")
    .optional(),
  phone: OptionalTrimmedText,
  username: OptionalTrimmedText,
  canLogin: z.boolean().optional(),
  isActive: z.boolean().optional(),
  newPassword: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự.").optional(),
  ),
  note: OptionalTrimmedText,
});

export type CustomerContact = z.infer<typeof CustomerContactSchema>;
export type PortalPasswordLoginInput = z.infer<typeof PortalPasswordLoginSchema>;
export type PortalOtpRequestInput = z.infer<typeof PortalOtpRequestSchema>;
export type PortalOtpVerifyInput = z.infer<typeof PortalOtpVerifySchema>;
export type CreatePortalAccountInput = z.input<typeof CreatePortalAccountInputSchema>;
export type ParsedCreatePortalAccountInput = z.infer<typeof CreatePortalAccountInputSchema>;
export type UpdatePortalAccountInput = z.infer<typeof UpdatePortalAccountInputSchema>;

export interface PortalAccountListItem {
  contact: CustomerContact;
  companyName: string;
  taxCode: string;
  linkedCompanyCount: number;
}

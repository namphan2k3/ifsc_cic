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

export type CustomerContact = z.infer<typeof CustomerContactSchema>;
export type PortalPasswordLoginInput = z.infer<typeof PortalPasswordLoginSchema>;
export type PortalOtpRequestInput = z.infer<typeof PortalOtpRequestSchema>;
export type PortalOtpVerifyInput = z.infer<typeof PortalOtpVerifySchema>;

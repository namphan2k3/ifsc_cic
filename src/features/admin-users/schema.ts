import { z } from "zod";

export const AdminRoleEnum = z.enum([
  "super_admin",
  "license_operator",
  "sales_viewer",
]);

export const AdminUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(2).max(80),
  email: z.string().email(),
  fullName: z.string().min(1).max(160),
  role: AdminRoleEnum,
  unitCode: z.string().nullable().default(null),
  isActive: z.boolean().default(true),
  lastLoginAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const AdminLoginInputSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên đăng nhập hoặc email công vụ."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

export const CreateAdminUserInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Tên đăng nhập tối thiểu 2 ký tự.")
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/, "Tên đăng nhập chỉ gồm chữ, số và dấu chấm/gạch."),
  email: z.string().trim().toLowerCase().email("Email công vụ không hợp lệ."),
  fullName: z.string().trim().min(2, "Họ và tên không được để trống.").max(160),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự."),
  role: AdminRoleEnum.default("license_operator"),
  unitCode: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const UpdateAdminUserInputSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ.").optional(),
  fullName: z.string().trim().min(2).max(160).optional(),
  password: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự.").optional(),
  role: AdminRoleEnum.optional(),
  unitCode: z.string().trim().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type AdminRole = z.infer<typeof AdminRoleEnum>;
export type AdminUser = z.infer<typeof AdminUserSchema>;
export type AdminLoginInput = z.infer<typeof AdminLoginInputSchema>;
export type CreateAdminUserInput = z.infer<typeof CreateAdminUserInputSchema>;
export type UpdateAdminUserInput = z.infer<typeof UpdateAdminUserInputSchema>;

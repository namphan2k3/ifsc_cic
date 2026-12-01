import "server-only";
import { getAdminUserRepository } from "@/lib/repo-factory";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  AdminLoginInputSchema,
  CreateAdminUserInputSchema,
  UpdateAdminUserInputSchema,
  type AdminUser,
} from "./schema";
import type { AdminUserFilter } from "./repository";

export const adminUsersService = {
  async listUsers(filter?: AdminUserFilter): Promise<AdminUser[]> {
    const repo = getAdminUserRepository();
    return repo.findAll(filter);
  },

  async authenticateAdmin(rawInput: unknown): Promise<AdminUser> {
    const parsed = AdminLoginInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Thông tin đăng nhập không hợp lệ.");
    }

    const repo = getAdminUserRepository();
    const authRecord = await repo.findAuthByIdentifier(parsed.data.identifier);
    if (!authRecord) {
      throw new Error("Tài khoản hoặc mật khẩu không chính xác.");
    }

    if (!authRecord.user.isActive) {
      throw new Error("Tài khoản nhân sự này hiện đang bị khóa. Vui lòng liên hệ Quản trị viên.");
    }

    const valid = await verifyPassword(parsed.data.password, authRecord.passwordHash);
    if (!valid) {
      throw new Error("Tài khoản hoặc mật khẩu không chính xác.");
    }

    await repo.touchLastLogin(authRecord.user.id);
    return authRecord.user;
  },

  async createUser(rawInput: unknown): Promise<AdminUser> {
    const parsed = CreateAdminUserInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu nhân sự không hợp lệ.");
    }

    const repo = getAdminUserRepository();
    const existingByUsername = await repo.findAuthByIdentifier(parsed.data.username);
    if (existingByUsername) {
      throw new Error(`Tên đăng nhập "${parsed.data.username}" đã tồn tại.`);
    }

    const existingByEmail = await repo.findAuthByIdentifier(parsed.data.email);
    if (existingByEmail) {
      throw new Error(`Email "${parsed.data.email}" đã được sử dụng.`);
    }

    const passwordHash = await hashPassword(parsed.data.password);
    return repo.create({
      username: parsed.data.username,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      passwordHash,
      role: parsed.data.role,
      unitCode: parsed.data.unitCode ?? null,
      isActive: parsed.data.isActive,
    });
  },

  async updateUser(
    id: string,
    rawInput: unknown,
    currentActorId?: string,
  ): Promise<AdminUser> {
    const parsed = UpdateAdminUserInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ.");
    }

    const repo = getAdminUserRepository();
    const current = await repo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy tài khoản nhân sự.");
    }

    if (currentActorId && current.id === currentActorId) {
      if (parsed.data.isActive === false) {
        throw new Error("Không thể tự khóa tài khoản đang đăng nhập của chính bạn.");
      }
      if (parsed.data.role && parsed.data.role !== "super_admin") {
        throw new Error("Không thể tự hạ quyền Quản trị cao nhất của chính bạn.");
      }
    }

    if (parsed.data.email && parsed.data.email !== current.email) {
      const emailTaken = await repo.findAuthByIdentifier(parsed.data.email);
      if (emailTaken && emailTaken.user.id !== id) {
        throw new Error(`Email "${parsed.data.email}" đã thuộc về nhân sự khác.`);
      }
    }

    const passwordHash = parsed.data.password
      ? await hashPassword(parsed.data.password)
      : undefined;

    const updated = await repo.update(id, {
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      passwordHash,
      role: parsed.data.role,
      unitCode: parsed.data.unitCode,
      isActive: parsed.data.isActive,
    });

    if (!updated) {
      throw new Error("Cập nhật tài khoản nhân sự thất bại.");
    }
    return updated;
  },
};

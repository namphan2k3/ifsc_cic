import type { AdminRole, AdminUser } from "./schema";

export interface AdminUserFilter {
  search?: string;
  role?: AdminRole | "all";
  status?: "active" | "inactive" | "all";
}

export interface AdminUserAuthRecord {
  user: AdminUser;
  passwordHash: string;
}

export interface CreateAdminUserRepoRecord {
  username: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: AdminRole;
  unitCode: string | null;
  isActive: boolean;
}

export interface UpdateAdminUserRepoPatch {
  email?: string;
  fullName?: string;
  passwordHash?: string;
  role?: AdminRole;
  unitCode?: string | null;
  isActive?: boolean;
}

export interface AdminUserRepository {
  findAll(filter?: AdminUserFilter): Promise<AdminUser[]>;
  findById(id: string): Promise<AdminUser | null>;
  findAuthByIdentifier(identifier: string): Promise<AdminUserAuthRecord | null>;
  create(record: CreateAdminUserRepoRecord): Promise<AdminUser>;
  update(id: string, patch: UpdateAdminUserRepoPatch): Promise<AdminUser | null>;
  touchLastLogin(id: string): Promise<void>;
}

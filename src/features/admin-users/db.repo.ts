import "server-only";
import { AdminUserSchema, type AdminUser } from "./schema";
import type {
  AdminUserAuthRecord,
  AdminUserFilter,
  AdminUserRepository,
  CreateAdminUserRepoRecord,
  UpdateAdminUserRepoPatch,
} from "./repository";

export interface AdminUserDbRow {
  id: string;
  username: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: string;
  unit_code: string | null;
  is_active: boolean;
  last_login_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/**
 * Strips `password_hash` unconditionally before returning domain entity (Chốt chặn 4).
 */
export function toAdminUser(row: AdminUserDbRow): AdminUser {
  return AdminUserSchema.parse({
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    unitCode: row.unit_code,
    isActive: row.is_active,
    lastLoginAt:
      row.last_login_at instanceof Date ? row.last_login_at.toISOString() : row.last_login_at,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbAdminUserRepository implements AdminUserRepository {
  async findAll(_filter?: AdminUserFilter): Promise<AdminUser[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<AdminUser | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findAuthByIdentifier(_identifier: string): Promise<AdminUserAuthRecord | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_record: CreateAdminUserRepoRecord): Promise<AdminUser> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(_id: string, _patch: UpdateAdminUserRepoPatch): Promise<AdminUser | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async touchLastLogin(_id: string): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

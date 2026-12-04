import "server-only";
import { dbExec, dbQuery, dbQueryOne } from "@/lib/db/pool";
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
  async findAll(filter?: AdminUserFilter): Promise<AdminUser[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.role && filter.role !== "all") {
      params.push(filter.role);
      conditions.push(`role = $${params.length}`);
    }
    if (filter?.status === "active") {
      conditions.push("is_active = TRUE");
    } else if (filter?.status === "inactive") {
      conditions.push("is_active = FALSE");
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(username ILIKE ${p} OR email ILIKE ${p} OR full_name ILIKE ${p} OR COALESCE(unit_code, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<AdminUserDbRow>(
      `SELECT *
       FROM cic_license.admin_users
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(toAdminUser);
  }

  async findById(id: string): Promise<AdminUser | null> {
    const row = await dbQueryOne<AdminUserDbRow>(
      "SELECT * FROM cic_license.admin_users WHERE id = $1",
      [id],
    );
    return row ? toAdminUser(row) : null;
  }

  async findAuthByIdentifier(identifier: string): Promise<AdminUserAuthRecord | null> {
    const norm = identifier.trim().toLowerCase();
    const row = await dbQueryOne<AdminUserDbRow>(
      `SELECT *
       FROM cic_license.admin_users
       WHERE LOWER(username) = $1 OR LOWER(email) = $1
       LIMIT 1`,
      [norm],
    );
    if (!row) return null;
    return {
      user: toAdminUser(row),
      passwordHash: row.password_hash,
    };
  }

  async create(record: CreateAdminUserRepoRecord): Promise<AdminUser> {
    const row = await dbQueryOne<AdminUserDbRow>(
      `INSERT INTO cic_license.admin_users
        (username, email, full_name, password_hash, role, unit_code, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        record.username,
        record.email,
        record.fullName,
        record.passwordHash,
        record.role,
        record.unitCode,
        record.isActive,
      ],
    );
    if (!row) {
      throw new Error("Không thể tạo tài khoản quản trị mới.");
    }
    return toAdminUser(row);
  }

  async update(id: string, patch: UpdateAdminUserRepoPatch): Promise<AdminUser | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (patch.email !== undefined) {
      params.push(patch.email);
      sets.push(`email = $${params.length}`);
    }
    if (patch.fullName !== undefined) {
      params.push(patch.fullName);
      sets.push(`full_name = $${params.length}`);
    }
    if (patch.passwordHash !== undefined) {
      params.push(patch.passwordHash);
      sets.push(`password_hash = $${params.length}`);
    }
    if (patch.role !== undefined) {
      params.push(patch.role);
      sets.push(`role = $${params.length}`);
    }
    if (patch.unitCode !== undefined) {
      params.push(patch.unitCode);
      sets.push(`unit_code = $${params.length}`);
    }
    if (patch.isActive !== undefined) {
      params.push(patch.isActive);
      sets.push(`is_active = $${params.length}`);
    }

    sets.push("updated_at = NOW()");
    params.push(id);

    const row = await dbQueryOne<AdminUserDbRow>(
      `UPDATE cic_license.admin_users
       SET ${sets.join(", ")}
       WHERE id = $${params.length}
       RETURNING *`,
      params,
    );
    return row ? toAdminUser(row) : null;
  }

  async touchLastLogin(id: string): Promise<void> {
    await dbExec(
      "UPDATE cic_license.admin_users SET last_login_at = NOW() WHERE id = $1",
      [id],
    );
  }
}

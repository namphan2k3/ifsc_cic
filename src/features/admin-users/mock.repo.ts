import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawAdminUsers from "@/mocks/data/admin-users.json";
import { AdminUserSchema, type AdminUser } from "./schema";
import type {
  AdminUserAuthRecord,
  AdminUserFilter,
  AdminUserRepository,
  CreateAdminUserRepoRecord,
  UpdateAdminUserRepoPatch,
} from "./repository";

const StoredMockAdminUserSchema = AdminUserSchema.extend({
  passwordHash: z.string().min(10),
});

type StoredMockAdminUser = z.infer<typeof StoredMockAdminUserSchema>;

const initialRecords = z.array(StoredMockAdminUserSchema).parse(rawAdminUsers);

function stripSecret(record: StoredMockAdminUser): AdminUser {
  const { passwordHash: _omitted, ...publicFields } = record;
  return AdminUserSchema.parse(publicFields);
}

export class MockAdminUserRepository implements AdminUserRepository {
  private items: StoredMockAdminUser[] = initialRecords.map((r) => ({ ...r }));

  async findAll(filter?: AdminUserFilter): Promise<AdminUser[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const role = filter?.role ?? "all";
    const status = filter?.status ?? "all";

    return this.items
      .filter((item) => {
        if (role !== "all" && item.role !== role) return false;
        if (status === "active" && !item.isActive) return false;
        if (status === "inactive" && item.isActive) return false;
        if (q) {
          const matched =
            item.username.toLowerCase().includes(q) ||
            item.email.toLowerCase().includes(q) ||
            item.fullName.toLowerCase().includes(q) ||
            (item.unitCode?.toLowerCase().includes(q) ?? false);
          if (!matched) return false;
        }
        return true;
      })
      .map(stripSecret);
  }

  async findById(id: string): Promise<AdminUser | null> {
    const found = this.items.find((item) => item.id === id);
    return found ? stripSecret(found) : null;
  }

  async findAuthByIdentifier(identifier: string): Promise<AdminUserAuthRecord | null> {
    const norm = identifier.trim().toLowerCase();
    const found = this.items.find(
      (item) =>
        item.username.toLowerCase() === norm || item.email.toLowerCase() === norm,
    );
    if (!found) return null;
    return {
      user: stripSecret(found),
      passwordHash: found.passwordHash,
    };
  }

  async create(record: CreateAdminUserRepoRecord): Promise<AdminUser> {
    const now = new Date().toISOString();
    const created: StoredMockAdminUser = StoredMockAdminUserSchema.parse({
      id: crypto.randomUUID(),
      username: record.username,
      email: record.email,
      fullName: record.fullName,
      passwordHash: record.passwordHash,
      role: record.role,
      unitCode: record.unitCode,
      isActive: record.isActive,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    });
    this.items = [created, ...this.items];
    return stripSecret(created);
  }

  async update(id: string, patch: UpdateAdminUserRepoPatch): Promise<AdminUser | null> {
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const current = this.items[idx]!;
    const updated: StoredMockAdminUser = StoredMockAdminUserSchema.parse({
      ...current,
      email: patch.email ?? current.email,
      fullName: patch.fullName ?? current.fullName,
      passwordHash: patch.passwordHash ?? current.passwordHash,
      role: patch.role ?? current.role,
      unitCode: patch.unitCode !== undefined ? patch.unitCode : current.unitCode,
      isActive: patch.isActive !== undefined ? patch.isActive : current.isActive,
      updatedAt: new Date().toISOString(),
    });
    this.items[idx] = updated;
    return stripSecret(updated);
  }

  async touchLastLogin(id: string): Promise<void> {
    const found = this.items.find((item) => item.id === id);
    if (found) {
      found.lastLoginAt = new Date().toISOString();
    }
  }
}

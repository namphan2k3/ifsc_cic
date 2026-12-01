import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawContacts from "@/mocks/data/customer-contacts.json";
import {
  CustomerContactSchema,
  type CustomerContact,
  type ParsedCreatePortalAccountInput,
  type UpdatePortalAccountInput,
} from "./schema";
import type { ContactAuthRecord, CustomerContactRepository } from "./repository";

const StoredMockContactSchema = CustomerContactSchema.extend({
  passwordHash: z.string().nullable().default(null),
  resetTokenHash: z.string().nullable().default(null),
  resetTokenExpiresAt: z.string().nullable().default(null),
  otpCodeHash: z.string().nullable().default(null),
  otpExpiresAt: z.string().nullable().default(null),
  otpAttempts: z.number().int().nonnegative().default(0),
  otpCooldownUntil: z.string().nullable().default(null),
});

type StoredMockContact = z.infer<typeof StoredMockContactSchema>;

const globalForContacts = globalThis as unknown as {
  __cicLicenseContactsStore?: StoredMockContact[];
};

function getContactsStore(): StoredMockContact[] {
  if (!globalForContacts.__cicLicenseContactsStore) {
    globalForContacts.__cicLicenseContactsStore = z
      .array(StoredMockContactSchema)
      .parse(rawContacts);
  }
  return globalForContacts.__cicLicenseContactsStore;
}

export function resetMockContactsStoreForTest(): void {
  globalForContacts.__cicLicenseContactsStore = undefined;
}

function toPublicContact(record: StoredMockContact): CustomerContact {
  const {
    passwordHash: _p,
    resetTokenHash: _r,
    resetTokenExpiresAt: _re,
    otpCodeHash: _o,
    otpExpiresAt: _oe,
    otpAttempts: _oa,
    otpCooldownUntil: _oc,
    ...publicFields
  } = record;
  return CustomerContactSchema.parse(publicFields);
}

function toAuthRecord(record: StoredMockContact): ContactAuthRecord {
  return {
    contact: toPublicContact(record),
    passwordHash: record.passwordHash,
    resetTokenHash: record.resetTokenHash,
    resetTokenExpiresAt: record.resetTokenExpiresAt,
    otpCodeHash: record.otpCodeHash,
    otpExpiresAt: record.otpExpiresAt,
    otpAttempts: record.otpAttempts,
    otpCooldownUntil: record.otpCooldownUntil,
  };
}

export class MockCustomerContactRepository implements CustomerContactRepository {
  async findAll(): Promise<CustomerContact[]> {
    return getContactsStore().map(toPublicContact);
  }

  async findByCustomerId(customerId: string): Promise<CustomerContact[]> {
    return getContactsStore()
      .filter((item) => item.customerId === customerId)
      .map(toPublicContact);
  }

  async findById(id: string): Promise<CustomerContact | null> {
    const found = getContactsStore().find((item) => item.id === id);
    return found ? toPublicContact(found) : null;
  }

  async findByCustomerAndEmail(
    customerId: string,
    email: string,
  ): Promise<CustomerContact | null> {
    const norm = email.trim().toLowerCase();
    const found = getContactsStore().find(
      (item) => item.customerId === customerId && item.email.toLowerCase() === norm,
    );
    return found ? toPublicContact(found) : null;
  }

  async create(
    input: ParsedCreatePortalAccountInput,
    passwordHash: string | null,
  ): Promise<CustomerContact> {
    const now = new Date().toISOString();
    const record: StoredMockContact = StoredMockContactSchema.parse({
      id: crypto.randomUUID(),
      customerId: input.customerId,
      fullName: input.fullName,
      position: input.position ?? null,
      email: input.email.trim().toLowerCase(),
      phone: input.phone ?? null,
      canLogin: input.canLogin,
      isActive: input.isActive,
      username: input.username ?? null,
      dataOrigin: "manual",
      erpContactId: null,
      lastLoginAt: null,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      otpCodeHash: null,
      otpExpiresAt: null,
      otpAttempts: 0,
      otpCooldownUntil: null,
    });
    getContactsStore().unshift(record);
    return toPublicContact(record);
  }

  async update(
    id: string,
    input: UpdatePortalAccountInput,
    newPasswordHash?: string,
  ): Promise<CustomerContact> {
    const store = getContactsStore();
    const index = store.findIndex((item) => item.id === id);
    const current = index === -1 ? undefined : store[index];
    if (!current) {
      throw new Error("Không tìm thấy tài khoản Cổng Khách hàng cần cập nhật.");
    }

    const updated: StoredMockContact = StoredMockContactSchema.parse({
      ...current,
      fullName: input.fullName ?? current.fullName,
      position: input.position !== undefined ? input.position : current.position,
      email: input.email ? input.email.trim().toLowerCase() : current.email,
      phone: input.phone !== undefined ? input.phone : current.phone,
      username: input.username !== undefined ? input.username : current.username,
      canLogin: input.canLogin ?? current.canLogin,
      isActive: input.isActive ?? current.isActive,
      note: input.note !== undefined ? input.note : current.note,
      passwordHash: newPasswordHash !== undefined ? newPasswordHash : current.passwordHash,
      updatedAt: new Date().toISOString(),
    });
    store[index] = updated;
    return toPublicContact(updated);
  }

  async syncPasswordHashByEmail(email: string, passwordHash: string): Promise<void> {
    const norm = email.trim().toLowerCase();
    const now = new Date().toISOString();
    for (const item of getContactsStore()) {
      if (item.email.toLowerCase() === norm) {
        item.passwordHash = passwordHash;
        item.updatedAt = now;
      }
    }
  }

  async findLoginCandidatesByIdentifier(identifier: string): Promise<ContactAuthRecord[]> {
    const norm = identifier.trim().toLowerCase();
    return getContactsStore()
      .filter(
        (item) =>
          item.canLogin &&
          item.isActive &&
          (item.email.toLowerCase() === norm ||
            (item.username?.toLowerCase() ?? "") === norm),
      )
      .map(toAuthRecord);
  }

  async findLoginCandidatesByEmail(email: string): Promise<ContactAuthRecord[]> {
    const norm = email.trim().toLowerCase();
    return getContactsStore()
      .filter((item) => item.canLogin && item.isActive && item.email.toLowerCase() === norm)
      .map(toAuthRecord);
  }

  async findByResetTokenHash(tokenHash: string): Promise<ContactAuthRecord | null> {
    const found = getContactsStore().find(
      (item) => item.canLogin && item.isActive && item.resetTokenHash === tokenHash,
    );
    return found ? toAuthRecord(found) : null;
  }

  async saveOtpChallengeByEmail(
    email: string,
    otpCodeHash: string,
    expiresAtIso: string,
    cooldownUntilIso: string,
  ): Promise<void> {
    const norm = email.trim().toLowerCase();
    for (const item of getContactsStore()) {
      if (item.canLogin && item.isActive && item.email.toLowerCase() === norm) {
        item.otpCodeHash = otpCodeHash;
        item.otpExpiresAt = expiresAtIso;
        item.otpAttempts = 0;
        item.otpCooldownUntil = cooldownUntilIso;
      }
    }
  }

  async incrementOtpAttemptsByEmail(email: string): Promise<number> {
    const norm = email.trim().toLowerCase();
    let maxAttempts = 0;
    for (const item of getContactsStore()) {
      if (item.canLogin && item.isActive && item.email.toLowerCase() === norm) {
        item.otpAttempts += 1;
        if (item.otpAttempts > maxAttempts) maxAttempts = item.otpAttempts;
        if (item.otpAttempts >= 5) {
          item.otpCodeHash = null;
          item.otpExpiresAt = null;
        }
      }
    }
    return maxAttempts;
  }

  async clearOtpByEmail(email: string): Promise<void> {
    const norm = email.trim().toLowerCase();
    for (const item of getContactsStore()) {
      if (item.email.toLowerCase() === norm) {
        item.otpCodeHash = null;
        item.otpExpiresAt = null;
        item.otpAttempts = 0;
      }
    }
  }

  async saveResetToken(
    contactId: string,
    tokenHash: string,
    expiresAtIso: string,
  ): Promise<void> {
    const found = getContactsStore().find((item) => item.id === contactId);
    if (found) {
      found.resetTokenHash = tokenHash;
      found.resetTokenExpiresAt = expiresAtIso;
    }
  }

  async consumeResetTokenAndSetPassword(
    contactId: string,
    newPasswordHash: string,
  ): Promise<void> {
    const found = getContactsStore().find((item) => item.id === contactId);
    if (found) {
      found.resetTokenHash = null;
      found.resetTokenExpiresAt = null;
      await this.syncPasswordHashByEmail(found.email, newPasswordHash);
    }
  }

  async touchLastLogin(contactId: string): Promise<void> {
    const found = getContactsStore().find((item) => item.id === contactId);
    if (found) {
      found.lastLoginAt = new Date().toISOString();
    }
  }
}

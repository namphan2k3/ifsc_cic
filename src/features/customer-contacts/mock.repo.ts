import "server-only";
import { z } from "zod";
import rawContacts from "@/mocks/data/customer-contacts.json";
import { CustomerContactSchema, type CustomerContact } from "./schema";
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

const initialRecords = z.array(StoredMockContactSchema).parse(rawContacts);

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
  private items: StoredMockContact[] = initialRecords.map((r) => ({ ...r }));

  async findByCustomerId(customerId: string): Promise<CustomerContact[]> {
    return this.items
      .filter((item) => item.customerId === customerId)
      .map(toPublicContact);
  }

  async findById(id: string): Promise<CustomerContact | null> {
    const found = this.items.find((item) => item.id === id);
    return found ? toPublicContact(found) : null;
  }

  async findLoginCandidatesByIdentifier(identifier: string): Promise<ContactAuthRecord[]> {
    const norm = identifier.trim().toLowerCase();
    return this.items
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
    return this.items
      .filter((item) => item.canLogin && item.isActive && item.email.toLowerCase() === norm)
      .map(toAuthRecord);
  }

  async findByResetTokenHash(tokenHash: string): Promise<ContactAuthRecord | null> {
    const found = this.items.find(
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
    for (const item of this.items) {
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
    for (const item of this.items) {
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
    for (const item of this.items) {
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
    const found = this.items.find((item) => item.id === contactId);
    if (found) {
      found.resetTokenHash = tokenHash;
      found.resetTokenExpiresAt = expiresAtIso;
    }
  }

  async consumeResetTokenAndSetPassword(
    contactId: string,
    newPasswordHash: string,
  ): Promise<void> {
    const found = this.items.find((item) => item.id === contactId);
    if (found) {
      found.passwordHash = newPasswordHash;
      found.resetTokenHash = null;
      found.resetTokenExpiresAt = null;
      found.updatedAt = new Date().toISOString();
    }
  }

  async touchLastLogin(contactId: string): Promise<void> {
    const found = this.items.find((item) => item.id === contactId);
    if (found) {
      found.lastLoginAt = new Date().toISOString();
    }
  }
}

import "server-only";
import {
  CustomerContactSchema,
  type CustomerContact,
  type ParsedCreatePortalAccountInput,
  type UpdatePortalAccountInput,
} from "./schema";
import type { ContactAuthRecord, CustomerContactRepository } from "./repository";

export interface CustomerContactDbRow {
  id: string;
  customer_id: string;
  full_name: string;
  position: string | null;
  email: string;
  phone: string | null;
  can_login: boolean;
  is_active: boolean;
  username: string | null;
  password_hash: string | null;
  reset_token_hash: string | null;
  reset_token_expires_at: Date | string | null;
  otp_code_hash: string | null;
  otp_expires_at: Date | string | null;
  otp_attempts: number;
  otp_cooldown_until: Date | string | null;
  data_origin: string;
  erp_contact_id: string | null;
  last_login_at: Date | string | null;
  note: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/**
 * Strips `password_hash`, `reset_token_hash`, and `otp_code_hash` unconditionally (Chốt chặn 4).
 */
export function toCustomerContact(row: CustomerContactDbRow): CustomerContact {
  return CustomerContactSchema.parse({
    id: row.id,
    customerId: row.customer_id,
    fullName: row.full_name,
    position: row.position,
    email: row.email,
    phone: row.phone,
    canLogin: row.can_login,
    isActive: row.is_active,
    username: row.username,
    dataOrigin: row.data_origin,
    erpContactId: row.erp_contact_id,
    lastLoginAt:
      row.last_login_at instanceof Date ? row.last_login_at.toISOString() : row.last_login_at,
    note: row.note,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbCustomerContactRepository implements CustomerContactRepository {
  async findAll(): Promise<CustomerContact[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByCustomerId(_customerId: string): Promise<CustomerContact[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<CustomerContact | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByCustomerAndEmail(
    _customerId: string,
    _email: string,
  ): Promise<CustomerContact | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(
    _input: ParsedCreatePortalAccountInput,
    _passwordHash: string | null,
  ): Promise<CustomerContact> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(
    _id: string,
    _input: UpdatePortalAccountInput,
    _newPasswordHash?: string,
  ): Promise<CustomerContact> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async syncPasswordHashByEmail(_email: string, _passwordHash: string): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findLoginCandidatesByIdentifier(_identifier: string): Promise<ContactAuthRecord[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findLoginCandidatesByEmail(_email: string): Promise<ContactAuthRecord[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByResetTokenHash(_tokenHash: string): Promise<ContactAuthRecord | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async saveOtpChallengeByEmail(
    _email: string,
    _otpCodeHash: string,
    _expiresAtIso: string,
    _cooldownUntilIso: string,
  ): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async incrementOtpAttemptsByEmail(_email: string): Promise<number> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async clearOtpByEmail(_email: string): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async saveResetToken(
    _contactId: string,
    _tokenHash: string,
    _expiresAtIso: string,
  ): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async consumeResetTokenAndSetPassword(
    _contactId: string,
    _newPasswordHash: string,
  ): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async touchLastLogin(_contactId: string): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

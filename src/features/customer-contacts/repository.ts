import type {
  CustomerContact,
  ParsedCreatePortalAccountInput,
  UpdatePortalAccountInput,
} from "./schema";

export interface ContactAuthRecord {
  contact: CustomerContact;
  passwordHash: string | null;
  resetTokenHash: string | null;
  resetTokenExpiresAt: string | null;
  otpCodeHash: string | null;
  otpExpiresAt: string | null;
  otpAttempts: number;
  otpCooldownUntil: string | null;
}

export interface CustomerContactRepository {
  findAll(): Promise<CustomerContact[]>;
  findByCustomerId(customerId: string): Promise<CustomerContact[]>;
  findById(id: string): Promise<CustomerContact | null>;
  findByCustomerAndEmail(customerId: string, email: string): Promise<CustomerContact | null>;
  create(
    input: ParsedCreatePortalAccountInput,
    passwordHash: string | null,
  ): Promise<CustomerContact>;
  update(
    id: string,
    input: UpdatePortalAccountInput,
    newPasswordHash?: string,
  ): Promise<CustomerContact>;
  syncPasswordHashByEmail(email: string, passwordHash: string): Promise<void>;
  findLoginCandidatesByIdentifier(identifier: string): Promise<ContactAuthRecord[]>;
  findLoginCandidatesByEmail(email: string): Promise<ContactAuthRecord[]>;
  findByResetTokenHash(tokenHash: string): Promise<ContactAuthRecord | null>;
  saveOtpChallengeByEmail(
    email: string,
    otpCodeHash: string,
    expiresAtIso: string,
    cooldownUntilIso: string,
  ): Promise<void>;
  incrementOtpAttemptsByEmail(email: string): Promise<number>;
  clearOtpByEmail(email: string): Promise<void>;
  saveResetToken(contactId: string, tokenHash: string, expiresAtIso: string): Promise<void>;
  consumeResetTokenAndSetPassword(contactId: string, newPasswordHash: string): Promise<void>;
  touchLastLogin(contactId: string): Promise<void>;
}

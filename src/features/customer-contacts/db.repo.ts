import "server-only";
import { dbExec, dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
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

function toIsoOrNull(value: Date | string | null): string | null {
  if (value === null) return null;
  return value instanceof Date ? value.toISOString() : value;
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
    lastLoginAt: toIsoOrNull(row.last_login_at),
    note: row.note,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

function toAuthRecord(row: CustomerContactDbRow): ContactAuthRecord {
  return {
    contact: toCustomerContact(row),
    passwordHash: row.password_hash,
    resetTokenHash: row.reset_token_hash,
    resetTokenExpiresAt: toIsoOrNull(row.reset_token_expires_at),
    otpCodeHash: row.otp_code_hash,
    otpExpiresAt: toIsoOrNull(row.otp_expires_at),
    otpAttempts: row.otp_attempts,
    otpCooldownUntil: toIsoOrNull(row.otp_cooldown_until),
  };
}

export class DbCustomerContactRepository implements CustomerContactRepository {
  async findAll(): Promise<CustomerContact[]> {
    const res = await dbQuery<CustomerContactDbRow>(
      "SELECT * FROM cic_license.customer_contacts ORDER BY created_at DESC",
    );
    return res.rows.map(toCustomerContact);
  }

  async findByCustomerId(customerId: string): Promise<CustomerContact[]> {
    const res = await dbQuery<CustomerContactDbRow>(
      "SELECT * FROM cic_license.customer_contacts WHERE customer_id = $1 ORDER BY created_at DESC",
      [customerId],
    );
    return res.rows.map(toCustomerContact);
  }

  async findById(id: string): Promise<CustomerContact | null> {
    const row = await dbQueryOne<CustomerContactDbRow>(
      "SELECT * FROM cic_license.customer_contacts WHERE id = $1",
      [id],
    );
    return row ? toCustomerContact(row) : null;
  }

  async findByCustomerAndEmail(
    customerId: string,
    email: string,
  ): Promise<CustomerContact | null> {
    const row = await dbQueryOne<CustomerContactDbRow>(
      `SELECT *
       FROM cic_license.customer_contacts
       WHERE customer_id = $1 AND LOWER(email) = $2
       LIMIT 1`,
      [customerId, email.trim().toLowerCase()],
    );
    return row ? toCustomerContact(row) : null;
  }

  async create(
    input: ParsedCreatePortalAccountInput,
    passwordHash: string | null,
  ): Promise<CustomerContact> {
    const row = await dbQueryOne<CustomerContactDbRow>(
      `INSERT INTO cic_license.customer_contacts
        (customer_id, full_name, position, email, phone, can_login, is_active,
         username, password_hash, data_origin, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'manual',$10)
       RETURNING *`,
      [
        input.customerId,
        input.fullName,
        input.position ?? null,
        input.email.trim().toLowerCase(),
        input.phone ?? null,
        input.canLogin,
        input.isActive,
        input.username ?? null,
        passwordHash,
        input.note ?? null,
      ],
    );
    if (!row) {
      throw new Error("Không thể tạo tài khoản Cổng Khách hàng mới.");
    }
    return toCustomerContact(row);
  }

  async update(
    id: string,
    input: UpdatePortalAccountInput,
    newPasswordHash?: string,
  ): Promise<CustomerContact> {
    const existingRow = await dbQueryOne<CustomerContactDbRow>(
      "SELECT * FROM cic_license.customer_contacts WHERE id = $1",
      [id],
    );
    if (!existingRow) {
      throw new Error("Không tìm thấy tài khoản Cổng Khách hàng cần cập nhật.");
    }

    const row = await dbQueryOne<CustomerContactDbRow>(
      `UPDATE cic_license.customer_contacts
       SET full_name = $1,
           position = $2,
           email = $3,
           phone = $4,
           username = $5,
           can_login = $6,
           is_active = $7,
           note = $8,
           password_hash = $9,
           updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        input.fullName ?? existingRow.full_name,
        input.position !== undefined ? input.position : existingRow.position,
        input.email ? input.email.trim().toLowerCase() : existingRow.email,
        input.phone !== undefined ? input.phone : existingRow.phone,
        input.username !== undefined ? input.username : existingRow.username,
        input.canLogin ?? existingRow.can_login,
        input.isActive ?? existingRow.is_active,
        input.note !== undefined ? input.note : existingRow.note,
        newPasswordHash !== undefined ? newPasswordHash : existingRow.password_hash,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy tài khoản Cổng Khách hàng cần cập nhật.");
    }
    return toCustomerContact(row);
  }

  async syncPasswordHashByEmail(email: string, passwordHash: string): Promise<void> {
    await dbExec(
      `UPDATE cic_license.customer_contacts
       SET password_hash = $1, updated_at = NOW()
       WHERE LOWER(email) = $2`,
      [passwordHash, email.trim().toLowerCase()],
    );
  }

  async findLoginCandidatesByIdentifier(identifier: string): Promise<ContactAuthRecord[]> {
    const norm = identifier.trim().toLowerCase();
    const res = await dbQuery<CustomerContactDbRow>(
      `SELECT *
       FROM cic_license.customer_contacts
       WHERE can_login = TRUE
         AND is_active = TRUE
         AND (LOWER(email) = $1 OR LOWER(COALESCE(username, '')) = $1)
       ORDER BY created_at ASC`,
      [norm],
    );
    return res.rows.map(toAuthRecord);
  }

  async findLoginCandidatesByEmail(email: string): Promise<ContactAuthRecord[]> {
    const res = await dbQuery<CustomerContactDbRow>(
      `SELECT *
       FROM cic_license.customer_contacts
       WHERE can_login = TRUE
         AND is_active = TRUE
         AND LOWER(email) = $1
       ORDER BY created_at ASC`,
      [email.trim().toLowerCase()],
    );
    return res.rows.map(toAuthRecord);
  }

  async findByResetTokenHash(tokenHash: string): Promise<ContactAuthRecord | null> {
    const row = await dbQueryOne<CustomerContactDbRow>(
      `SELECT *
       FROM cic_license.customer_contacts
       WHERE can_login = TRUE
         AND is_active = TRUE
         AND reset_token_hash = $1
       LIMIT 1`,
      [tokenHash],
    );
    return row ? toAuthRecord(row) : null;
  }

  async saveOtpChallengeByEmail(
    email: string,
    otpCodeHash: string,
    expiresAtIso: string,
    cooldownUntilIso: string,
  ): Promise<void> {
    await dbExec(
      `UPDATE cic_license.customer_contacts
       SET otp_code_hash = $1,
           otp_expires_at = $2::timestamptz,
           otp_attempts = 0,
           otp_cooldown_until = $3::timestamptz,
           updated_at = NOW()
       WHERE can_login = TRUE
         AND is_active = TRUE
         AND LOWER(email) = $4`,
      [otpCodeHash, expiresAtIso, cooldownUntilIso, email.trim().toLowerCase()],
    );
  }

  async incrementOtpAttemptsByEmail(email: string): Promise<number> {
    const res = await dbQuery<{ otp_attempts: number }>(
      `UPDATE cic_license.customer_contacts
       SET otp_attempts = otp_attempts + 1,
           otp_code_hash = CASE WHEN otp_attempts + 1 >= 5 THEN NULL ELSE otp_code_hash END,
           otp_expires_at = CASE WHEN otp_attempts + 1 >= 5 THEN NULL ELSE otp_expires_at END,
           updated_at = NOW()
       WHERE can_login = TRUE
         AND is_active = TRUE
         AND LOWER(email) = $1
       RETURNING otp_attempts`,
      [email.trim().toLowerCase()],
    );
    let maxAttempts = 0;
    for (const row of res.rows) {
      if (row.otp_attempts > maxAttempts) maxAttempts = row.otp_attempts;
    }
    return maxAttempts;
  }

  async clearOtpByEmail(email: string): Promise<void> {
    await dbExec(
      `UPDATE cic_license.customer_contacts
       SET otp_code_hash = NULL,
           otp_expires_at = NULL,
           otp_attempts = 0,
           updated_at = NOW()
       WHERE LOWER(email) = $1`,
      [email.trim().toLowerCase()],
    );
  }

  async saveResetToken(
    contactId: string,
    tokenHash: string,
    expiresAtIso: string,
  ): Promise<void> {
    await dbExec(
      `UPDATE cic_license.customer_contacts
       SET reset_token_hash = $1,
           reset_token_expires_at = $2::timestamptz,
           updated_at = NOW()
       WHERE id = $3`,
      [tokenHash, expiresAtIso, contactId],
    );
  }

  async consumeResetTokenAndSetPassword(
    contactId: string,
    newPasswordHash: string,
  ): Promise<void> {
    await withDbTransaction(async () => {
      const target = await dbQueryOne<{ email: string }>(
        `UPDATE cic_license.customer_contacts
         SET reset_token_hash = NULL,
             reset_token_expires_at = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING email`,
        [contactId],
      );
      if (target) {
        await this.syncPasswordHashByEmail(target.email, newPasswordHash);
      }
    });
  }

  async touchLastLogin(contactId: string): Promise<void> {
    await dbExec(
      "UPDATE cic_license.customer_contacts SET last_login_at = NOW() WHERE id = $1",
      [contactId],
    );
  }
}

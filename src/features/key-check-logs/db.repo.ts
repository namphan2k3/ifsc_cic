import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import {
  KeyCheckLogSchema,
  type CreateKeyCheckLogInput,
  type KeyCheckLog,
} from "./schema";
import type { KeyCheckLogRepository } from "./repository";

interface KeyCheckLogDbRow {
  id: string;
  license_key_id: string;
  vendor_status: string;
  raw_payload: Record<string, unknown> | null;
  checked_by: string | null;
  checked_at: Date | string;
}

function toKeyCheckLog(row: KeyCheckLogDbRow): KeyCheckLog {
  return KeyCheckLogSchema.parse({
    id: row.id,
    licenseKeyId: row.license_key_id,
    vendorStatus: row.vendor_status,
    rawPayload: row.raw_payload ?? {},
    checkedBy: row.checked_by,
    checkedAt:
      row.checked_at instanceof Date ? row.checked_at.toISOString() : row.checked_at,
  });
}

export class DbKeyCheckLogRepository implements KeyCheckLogRepository {
  async findByLicenseKeyId(licenseKeyId: string, limit = 30): Promise<KeyCheckLog[]> {
    const res = await dbQuery<KeyCheckLogDbRow>(
      `SELECT *
       FROM cic_license.key_check_logs
       WHERE license_key_id = $1
       ORDER BY checked_at DESC
       LIMIT $2`,
      [licenseKeyId, limit],
    );
    return res.rows.map(toKeyCheckLog);
  }

  async findAll(limit = 100): Promise<KeyCheckLog[]> {
    const res = await dbQuery<KeyCheckLogDbRow>(
      `SELECT *
       FROM cic_license.key_check_logs
       ORDER BY checked_at DESC
       LIMIT $1`,
      [limit],
    );
    return res.rows.map(toKeyCheckLog);
  }

  async create(input: CreateKeyCheckLogInput): Promise<KeyCheckLog> {
    const row = await dbQueryOne<KeyCheckLogDbRow>(
      `INSERT INTO cic_license.key_check_logs
        (license_key_id, vendor_status, raw_payload, checked_by, checked_at)
       VALUES ($1, $2, $3::jsonb, $4, COALESCE($5::timestamptz, NOW()))
       RETURNING *`,
      [
        input.licenseKeyId,
        input.vendorStatus,
        JSON.stringify(input.rawPayload ?? {}),
        input.checkedBy,
        input.checkedAt ?? null,
      ],
    );
    if (!row) {
      throw new Error("Không thể lưu lịch sử kiểm tra trạng thái hãng.");
    }
    return toKeyCheckLog(row);
  }
}

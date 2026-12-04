import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import type { SystemSettingRepository } from "./repository";
import type { SystemSettingKey, SystemSettingRecord } from "./schema";

interface SystemSettingDbRow {
  key: string;
  value_json: Record<string, unknown> | null;
  updated_by: string | null;
  updated_at: Date | string;
}

function toSystemSettingRecord(row: SystemSettingDbRow): SystemSettingRecord {
  return {
    key: row.key as SystemSettingKey,
    valueJson: row.value_json ?? {},
    updatedBy: row.updated_by,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

export class DbSystemSettingRepository implements SystemSettingRepository {
  async findByKey(key: SystemSettingKey): Promise<SystemSettingRecord | null> {
    const row = await dbQueryOne<SystemSettingDbRow>(
      "SELECT * FROM cic_license.system_settings WHERE key = $1",
      [key],
    );
    return row ? toSystemSettingRecord(row) : null;
  }

  async findAll(): Promise<SystemSettingRecord[]> {
    const res = await dbQuery<SystemSettingDbRow>(
      "SELECT * FROM cic_license.system_settings ORDER BY key ASC",
    );
    return res.rows.map(toSystemSettingRecord);
  }

  async upsert(
    key: SystemSettingKey,
    valueJson: Record<string, unknown>,
    updatedBy: string | null,
  ): Promise<SystemSettingRecord> {
    const row = await dbQueryOne<SystemSettingDbRow>(
      `INSERT INTO cic_license.system_settings (key, value_json, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
         SET value_json = EXCLUDED.value_json,
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()
       RETURNING *`,
      [key, JSON.stringify(valueJson), updatedBy],
    );
    if (!row) {
      throw new Error(`Không thể lưu cấu hình hệ thống (${key}).`);
    }
    return toSystemSettingRecord(row);
  }
}

import "server-only";
import type { SystemSettingRepository } from "./repository";
import type { SystemSettingKey, SystemSettingRecord } from "./schema";

export class DbSystemSettingRepository implements SystemSettingRepository {
  async findByKey(_key: SystemSettingKey): Promise<SystemSettingRecord | null> {
    throw new Error(
      "[DbSystemSettingRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.system_settings (Mốc 5.4B).",
    );
  }

  async findAll(): Promise<SystemSettingRecord[]> {
    throw new Error(
      "[DbSystemSettingRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.system_settings (Mốc 5.4B).",
    );
  }

  async upsert(
    _key: SystemSettingKey,
    _valueJson: Record<string, unknown>,
    _updatedBy: string | null,
  ): Promise<SystemSettingRecord> {
    throw new Error(
      "[DbSystemSettingRepository] Chưa kích hoạt kết nối PostgreSQL cic_license.system_settings (Mốc 5.4B).",
    );
  }
}

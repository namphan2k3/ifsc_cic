import type { SystemSettingKey, SystemSettingRecord } from "./schema";

export interface SystemSettingRepository {
  findByKey(key: SystemSettingKey): Promise<SystemSettingRecord | null>;
  findAll(): Promise<SystemSettingRecord[]>;
  upsert(
    key: SystemSettingKey,
    valueJson: Record<string, unknown>,
    updatedBy: string | null,
  ): Promise<SystemSettingRecord>;
}

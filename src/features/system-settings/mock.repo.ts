import "server-only";
import type { SystemSettingRepository } from "./repository";
import type { SystemSettingKey, SystemSettingRecord } from "./schema";

/**
 * Default standalone configuration (`BD-18`):
 * Third-party Vendor OpenAPI is OFF by default so the system operates 100% independently
 * using handover-based expiry (`fixed_months`) and perpetual tracking (`perpetual`).
 */
const DEFAULT_SETTINGS: SystemSettingRecord[] = [
  {
    key: "vendor_api_config",
    valueJson: {
      enabled: false,
      mode: "sandbox",
      baseUrl: "",
      accessKeyIdEncrypted: "",
      accessKeySecretEncrypted: "",
      timeoutMs: 8000,
      batchLimit: 200,
      concurrency: 5,
    },
    updatedBy: "Hệ thống khởi tạo",
    updatedAt: "2026-11-30T08:00:00.000Z",
  },
  {
    key: "smtp_config",
    valueJson: {
      mode: "simulated",
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: "",
      passEncrypted: "",
      fromName: "CIC Technology & Consultancy",
      fromAddress: "noreply@cic.com.vn",
      adminNotificationEmail: "info@cic.com.vn",
      testRedirectEmail: "",
    },
    updatedBy: "Hệ thống khởi tạo",
    updatedAt: "2026-11-30T08:00:00.000Z",
  },
  {
    key: "cic_erp_config",
    valueJson: {
      enabled: false,
      apiUrl: "",
      readOnlyTokenEncrypted: "",
      timeoutMs: 10000,
      syncIntervalMinutes: 60,
    },
    updatedBy: "Hệ thống khởi tạo",
    updatedAt: "2026-11-30T08:00:00.000Z",
  },
];

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_SYSTEM_SETTINGS__";

function cloneDefaults(): Map<SystemSettingKey, SystemSettingRecord> {
  const map = new Map<SystemSettingKey, SystemSettingRecord>();
  for (const item of DEFAULT_SETTINGS) {
    map.set(item.key, structuredClone(item));
  }
  return map;
}

function getStore(): Map<SystemSettingKey, SystemSettingRecord> {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = cloneDefaults();
  }
  return g[GLOBAL_STORE_KEY] as Map<SystemSettingKey, SystemSettingRecord>;
}

export function resetMockSystemSettingsStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = cloneDefaults();
}

export class MockSystemSettingRepository implements SystemSettingRepository {
  async findByKey(key: SystemSettingKey): Promise<SystemSettingRecord | null> {
    const found = getStore().get(key);
    return found ? structuredClone(found) : null;
  }

  async findAll(): Promise<SystemSettingRecord[]> {
    return Array.from(getStore().values()).map((item) => structuredClone(item));
  }

  async upsert(
    key: SystemSettingKey,
    valueJson: Record<string, unknown>,
    updatedBy: string | null,
  ): Promise<SystemSettingRecord> {
    const record: SystemSettingRecord = {
      key,
      valueJson: structuredClone(valueJson),
      updatedBy,
      updatedAt: new Date().toISOString(),
    };
    getStore().set(key, record);
    return structuredClone(record);
  }
}

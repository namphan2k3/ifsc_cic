import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/key-check-logs.json";
import {
  KeyCheckLogSchema,
  type CreateKeyCheckLogInput,
  type KeyCheckLog,
} from "./schema";
import type { KeyCheckLogRepository } from "./repository";

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_KEY_CHECK_LOGS__";

function loadStore(): KeyCheckLog[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = (seedData as unknown[]).map((row) =>
      KeyCheckLogSchema.parse(row),
    );
  }
  return g[GLOBAL_STORE_KEY] as KeyCheckLog[];
}

export function resetMockKeyCheckLogsStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = (seedData as unknown[]).map((row) =>
    KeyCheckLogSchema.parse(row),
  );
}

export class MockKeyCheckLogRepository implements KeyCheckLogRepository {
  async findByLicenseKeyId(licenseKeyId: string, limit = 30): Promise<KeyCheckLog[]> {
    return loadStore()
      .filter((row) => row.licenseKeyId === licenseKeyId)
      .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))
      .slice(0, limit);
  }

  async findAll(limit = 100): Promise<KeyCheckLog[]> {
    return [...loadStore()]
      .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))
      .slice(0, limit);
  }

  async create(input: CreateKeyCheckLogInput): Promise<KeyCheckLog> {
    const record = KeyCheckLogSchema.parse({
      id: randomUUID(),
      licenseKeyId: input.licenseKeyId,
      vendorStatus: input.vendorStatus,
      rawPayload: input.rawPayload,
      checkedBy: input.checkedBy,
      checkedAt: input.checkedAt ?? new Date().toISOString(),
    });
    loadStore().push(record);
    return record;
  }
}

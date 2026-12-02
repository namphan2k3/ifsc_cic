import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/alert-rules.json";
import {
  AlertRuleSchema,
  DuplicateAlertRuleError,
  type AlertRule,
} from "./schema";
import type { AlertRuleRepository, AlertRuleWritePayload } from "./repository";

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_ALERT_RULES__";

function parseSeed(): AlertRule[] {
  return (seedData as unknown[]).map((row) => AlertRuleSchema.parse(row));
}

function loadStore(): AlertRule[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = parseSeed();
  }
  return g[GLOBAL_STORE_KEY] as AlertRule[];
}

export function resetMockAlertRulesStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = parseSeed();
}

export class MockAlertRuleRepository implements AlertRuleRepository {
  async findAll(): Promise<AlertRule[]> {
    return loadStore()
      .map((item) => structuredClone(item))
      .sort((a, b) => {
        if (a.ruleType !== b.ruleType) {
          return a.ruleType === "before_or_after_expiry" ? -1 : 1;
        }
        return a.offsetDays - b.offsetDays;
      });
  }

  async findById(id: string): Promise<AlertRule | null> {
    const found = loadStore().find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async create(input: AlertRuleWritePayload): Promise<AlertRule> {
    const store = loadStore();
    const dup = store.find(
      (r) => r.ruleType === input.ruleType && r.offsetDays === input.offsetDays,
    );
    if (dup) {
      throw new DuplicateAlertRuleError(input.ruleType, input.offsetDays);
    }

    const created = AlertRuleSchema.parse({
      id: randomUUID(),
      ...input,
      updatedAt: new Date().toISOString(),
    });
    store.push(created);
    return structuredClone(created);
  }

  async update(id: string, input: AlertRuleWritePayload): Promise<AlertRule> {
    const store = loadStore();
    const idx = store.findIndex((r) => r.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy cấu hình lịch nhắc hạn.");
    }

    const dup = store.find(
      (r) =>
        r.id !== id &&
        r.ruleType === input.ruleType &&
        r.offsetDays === input.offsetDays,
    );
    if (dup) {
      throw new DuplicateAlertRuleError(input.ruleType, input.offsetDays);
    }

    const updated = AlertRuleSchema.parse({
      ...existing,
      ...input,
      updatedAt: new Date().toISOString(),
    });
    store[idx] = updated;
    return structuredClone(updated);
  }

  async delete(id: string): Promise<void> {
    const store = loadStore();
    const idx = store.findIndex((r) => r.id === id);
    if (idx < 0) {
      throw new Error("Không tìm thấy cấu hình lịch nhắc để xóa.");
    }
    store.splice(idx, 1);
  }
}

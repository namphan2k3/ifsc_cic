import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/audit-logs.json";
import {
  AuditLogSchema,
  redactSensitiveAuditFields,
  type AuditLog,
  type AuditLogFilter,
  type CreateAuditLogInput,
} from "./schema";
import type { AuditLogRepository } from "./repository";

const GLOBAL_STORE_KEY = "__CIC_LMS_MOCK_AUDIT_LOGS__";

function parseSeed(): AuditLog[] {
  return (seedData as unknown[]).map((row) => AuditLogSchema.parse(row));
}

function loadStore(): AuditLog[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = parseSeed();
  }
  return g[GLOBAL_STORE_KEY] as AuditLog[];
}

export function resetMockAuditLogsStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[GLOBAL_STORE_KEY] = parseSeed();
}

function toVietnamDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export class MockAuditLogRepository implements AuditLogRepository {
  async findAll(filter?: AuditLogFilter): Promise<AuditLog[]> {
    const search = filter?.search?.trim().toLowerCase() ?? "";
    const filtered = loadStore().filter((row) => {
      if (filter?.actorType && filter.actorType !== "all" && row.actorType !== filter.actorType) {
        return false;
      }
      if (filter?.action && filter.action !== "all" && row.action !== filter.action) {
        return false;
      }
      if (filter?.entityType && filter.entityType !== "all" && row.entityType !== filter.entityType) {
        return false;
      }
      if (filter?.dateFrom) {
        if (toVietnamDate(row.createdAt) < filter.dateFrom) return false;
      }
      if (filter?.dateTo) {
        if (toVietnamDate(row.createdAt) > filter.dateTo) return false;
      }
      if (search) {
        const hay = [
          row.actorName ?? "",
          row.action,
          row.entityType,
          row.entityId ?? "",
          row.ipAddress ?? "",
          JSON.stringify(row.diffSummary),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const sorted = filtered
      .map((r) => structuredClone(r))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const limit = filter?.limit ?? 200;
    return sorted.slice(0, limit);
  }

  async findById(id: string): Promise<AuditLog | null> {
    const found = loadStore().find((r) => r.id === id);
    return found ? structuredClone(found) : null;
  }

  async create(input: CreateAuditLogInput): Promise<AuditLog> {
    const created = AuditLogSchema.parse({
      id: randomUUID(),
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      diffSummary: redactSensitiveAuditFields(input.diffSummary),
      ipAddress: input.ipAddress ?? null,
      createdAt: new Date().toISOString(),
    });
    loadStore().unshift(created);
    return structuredClone(created);
  }
}

import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/email-logs.json";
import { renderCicEmailWrapper } from "@/lib/email/cic-email-wrapper";
import {
  EmailAlertDispatchSchema,
  EmailLogSchema,
  type DispatchKeyRef,
  type EmailAlertDispatch,
  type EmailLog,
  type EmailLogStatus,
} from "./schema";
import type {
  CreateEmailLogEntry,
  EmailLogFilter,
  EmailLogRepository,
} from "./repository";

const LOGS_STORE_KEY = "__CIC_LMS_MOCK_EMAIL_LOGS__";
const DISPATCH_STORE_KEY = "__CIC_LMS_MOCK_EMAIL_ALERT_DISPATCHES__";

function parseSeedLogs(): EmailLog[] {
  return (seedData as unknown[]).map((row) => {
    const parsed = EmailLogSchema.parse(row);
    if (!parsed.bodyHtml.trimStart().startsWith("<!DOCTYPE html>")) {
      return {
        ...parsed,
        bodyHtml: renderCicEmailWrapper(parsed.subject, parsed.bodyHtml),
      };
    }
    return parsed;
  });
}

function defaultSeedDispatches(): EmailAlertDispatch[] {
  return [
    EmailAlertDispatchSchema.parse({
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01",
      licenseKeyId: "66666666-6666-4666-8666-666666666603",
      alertRuleId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
      targetDate: "2026-12-18",
      emailLogId: "cccccccc-cccc-4ccc-8ccc-cccccccccc01",
      createdAt: "2026-11-18T00:30:00.000Z",
    }),
    EmailAlertDispatchSchema.parse({
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddd02",
      licenseKeyId: "66666666-6666-4666-8666-666666666605",
      alertRuleId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03",
      targetDate: "2026-10-01",
      emailLogId: "cccccccc-cccc-4ccc-8ccc-cccccccccc02",
      createdAt: "2026-10-31T00:30:00.000Z",
    }),
  ];
}

function loadLogs(): EmailLog[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[LOGS_STORE_KEY]) {
    g[LOGS_STORE_KEY] = parseSeedLogs();
  }
  return g[LOGS_STORE_KEY] as EmailLog[];
}

function loadDispatches(): EmailAlertDispatch[] {
  const g = globalThis as Record<string, unknown>;
  if (!g[DISPATCH_STORE_KEY]) {
    g[DISPATCH_STORE_KEY] = defaultSeedDispatches();
  }
  return g[DISPATCH_STORE_KEY] as EmailAlertDispatch[];
}

export function resetMockEmailLogsStoreForTest(): void {
  const g = globalThis as Record<string, unknown>;
  g[LOGS_STORE_KEY] = parseSeedLogs();
  g[DISPATCH_STORE_KEY] = defaultSeedDispatches();
}

export class MockEmailLogRepository implements EmailLogRepository {
  async findAll(filter?: EmailLogFilter, limit = 200): Promise<EmailLog[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const fromMs = filter?.fromDate ? new Date(`${filter.fromDate}T00:00:00+07:00`).getTime() : null;
    const toMs = filter?.toDate ? new Date(`${filter.toDate}T23:59:59+07:00`).getTime() : null;

    return loadLogs()
      .filter((row) => {
        if (filter?.status && filter.status !== "all" && row.status !== filter.status) {
          return false;
        }
        if (
          filter?.triggerType &&
          filter.triggerType !== "all" &&
          row.triggerType !== filter.triggerType
        ) {
          return false;
        }
        if (filter?.customerId && row.customerId !== filter.customerId) {
          return false;
        }
        if (fromMs !== null && !Number.isNaN(fromMs)) {
          if (new Date(row.createdAt).getTime() < fromMs) return false;
        }
        if (toMs !== null && !Number.isNaN(toMs)) {
          if (new Date(row.createdAt).getTime() > toMs) return false;
        }
        if (q) {
          const hit =
            row.recipientTo.toLowerCase().includes(q) ||
            (row.recipientCc?.toLowerCase().includes(q) ?? false) ||
            row.subject.toLowerCase().includes(q) ||
            (row.errorMessage?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((item) => structuredClone(item));
  }

  async findById(id: string): Promise<EmailLog | null> {
    const found = loadLogs().find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async createWithDispatches(
    entry: CreateEmailLogEntry,
    dispatches: DispatchKeyRef[] = [],
  ): Promise<EmailLog> {
    const dispatchStore = loadDispatches();

    // Enforce UNIQUE (licenseKeyId, alertRuleId, targetDate) before mutating
    for (const ref of dispatches) {
      const exists = dispatchStore.some(
        (d) =>
          d.licenseKeyId === ref.licenseKeyId &&
          d.alertRuleId === ref.alertRuleId &&
          d.targetDate === ref.targetDate,
      );
      if (exists) {
        throw new Error(
          `Key ${ref.licenseKeyId} đã được ghi nhận gửi mốc này cho ngày ${ref.targetDate}.`,
        );
      }
    }

    const now = new Date().toISOString();
    const created = EmailLogSchema.parse({
      id: randomUUID(),
      customerId: entry.customerId,
      templateId: entry.templateId,
      alertRuleId: entry.alertRuleId,
      recipientTo: entry.recipientTo,
      recipientCc: entry.recipientCc,
      subject: entry.subject,
      bodyHtml: entry.bodyHtml,
      triggerType: entry.triggerType,
      triggerMilestoneDays: entry.triggerMilestoneDays,
      status: entry.status ?? "pending",
      retryCount: 0,
      errorMessage: entry.errorMessage ?? null,
      sentAt: entry.status === "sent" ? now : null,
      createdAt: now,
    });

    loadLogs().push(created);

    for (const ref of dispatches) {
      dispatchStore.push(
        EmailAlertDispatchSchema.parse({
          id: randomUUID(),
          licenseKeyId: ref.licenseKeyId,
          alertRuleId: ref.alertRuleId,
          targetDate: ref.targetDate,
          emailLogId: created.id,
          createdAt: now,
        }),
      );
    }

    return structuredClone(created);
  }

  async markResult(
    id: string,
    patch: {
      status: EmailLogStatus;
      retryCount?: number;
      errorMessage: string | null;
      sentAt?: string | null;
      subject?: string;
      recipientTo?: string;
    },
  ): Promise<EmailLog> {
    const store = loadLogs();
    const idx = store.findIndex((item) => item.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi nhật ký email.");
    }
    const updated: EmailLog = {
      ...existing,
      status: patch.status,
      retryCount: patch.retryCount ?? existing.retryCount,
      errorMessage: patch.errorMessage,
      sentAt: patch.sentAt !== undefined ? patch.sentAt : existing.sentAt,
      subject: patch.subject ?? existing.subject,
      recipientTo: patch.recipientTo ?? existing.recipientTo,
    };
    store[idx] = updated;
    return structuredClone(updated);
  }

  async hasDispatch(ref: DispatchKeyRef): Promise<boolean> {
    return loadDispatches().some(
      (d) =>
        d.licenseKeyId === ref.licenseKeyId &&
        d.alertRuleId === ref.alertRuleId &&
        d.targetDate === ref.targetDate,
    );
  }

  async listDispatches(): Promise<EmailAlertDispatch[]> {
    return loadDispatches().map((item) => structuredClone(item));
  }

  async deleteLogAndDispatches(id: string): Promise<void> {
    const logs = loadLogs();
    const idx = logs.findIndex((l) => l.id === id);
    if (idx >= 0) logs.splice(idx, 1);

    const dispatches = loadDispatches();
    for (let i = dispatches.length - 1; i >= 0; i -= 1) {
      if (dispatches[i]?.emailLogId === id) {
        dispatches.splice(i, 1);
      }
    }
  }
}

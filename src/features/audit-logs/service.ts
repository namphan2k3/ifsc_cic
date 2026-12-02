import "server-only";
import { buildCsvDocument } from "@/lib/csv-utils";
import { getAuditLogRepository } from "@/lib/repo-factory";
import {
  AUDIT_ACTOR_TYPE_LABELS,
  AUDIT_ENTITY_LABELS,
  redactSensitiveAuditFields,
  type AuditLog,
  type AuditLogFilter,
  type CreateAuditLogInput,
} from "./schema";

function formatAuditTimeVn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(d);
}

export function extractRequestIp(request?: Request | null): string | null {
  if (!request) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || null;
}

export const auditLogsService = {
  /**
   * Fail-safe, automatically redacted Audit Logger (`BR-5.4.1`):
   * Never throws into calling business flows so an audit write glitch cannot break operations.
   */
  async recordAuditSafe(input: CreateAuditLogInput): Promise<AuditLog | null> {
    try {
      const sanitized: CreateAuditLogInput = {
        ...input,
        diffSummary: redactSensitiveAuditFields(input.diffSummary),
      };
      return await getAuditLogRepository().create(sanitized);
    } catch {
      return null;
    }
  },

  async listAuditLogs(filter?: AuditLogFilter): Promise<AuditLog[]> {
    return getAuditLogRepository().findAll(filter);
  },

  async getAuditLogById(id: string): Promise<AuditLog | null> {
    return getAuditLogRepository().findById(id);
  },

  /**
   * Generates UTF-8 BOM RFC-4180 CSV with Excel Formula Injection neutralization (`BR-5.4.2`).
   */
  async exportAuditLogsCsv(filter?: AuditLogFilter): Promise<string> {
    const logs = await getAuditLogRepository().findAll({
      ...filter,
      limit: filter?.limit ?? 1000,
    });

    const headers = [
      "Thời gian (VN)",
      "Phân hệ",
      "Người thực hiện",
      "Hành động",
      "Đối tượng",
      "Mã đối tượng",
      "Địa chỉ IP",
      "Chi tiết thay đổi (JSON đã che bí mật)",
    ];

    const rows = logs.map((row) => [
      formatAuditTimeVn(row.createdAt),
      AUDIT_ACTOR_TYPE_LABELS[row.actorType] ?? row.actorType,
      row.actorName ?? row.actorId ?? "Hệ thống",
      row.action,
      AUDIT_ENTITY_LABELS[row.entityType] ?? row.entityType,
      row.entityId ?? "",
      row.ipAddress ?? "",
      JSON.stringify(row.diffSummary),
    ]);

    return buildCsvDocument(headers, rows);
  },
};

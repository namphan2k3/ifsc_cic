import { z } from "zod";

export const AuditActorTypeEnum = z.enum(["admin", "portal", "system"]);
export type AuditActorType = z.infer<typeof AuditActorTypeEnum>;

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  actorType: AuditActorTypeEnum,
  actorId: z.string().nullable(),
  actorName: z.string().nullable(),
  action: z.string().min(1).max(120),
  entityType: z.string().min(1).max(80),
  entityId: z.string().nullable(),
  diffSummary: z.record(z.unknown()).default({}),
  ipAddress: z.string().nullable(),
  createdAt: z.string(),
});

export type AuditLog = z.infer<typeof AuditLogSchema>;

export interface AuditLogFilter {
  actorType?: AuditActorType | "all";
  action?: string;
  entityType?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  limit?: number;
}

export interface CreateAuditLogInput {
  actorType: AuditActorType;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  diffSummary?: Record<string, unknown>;
  ipAddress?: string | null;
}

export const AUDIT_ACTOR_TYPE_LABELS: Record<AuditActorType, string> = {
  admin: "Quản trị CIC",
  portal: "Cổng Khách hàng",
  system: "Hệ thống / Cron",
};

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  auth: "Phiên đăng nhập",
  admin_user: "Tài khoản nội bộ",
  customer_contact: "Tài khoản Portal KH",
  customer: "Khách hàng",
  contract: "Hợp đồng",
  license_key: "Bản quyền / Key",
  handover_document: "Biên bản / Giấy XN (NĐ 30)",
  support_request: "Yêu cầu Hỗ trợ",
  email_template: "Mẫu Email",
  alert_rule: "Lịch nhắc hạn",
  email_log: "Nhật ký Email",
  system_setting: "Cấu hình Tích hợp",
  integration_sync: "Đồng bộ tự động",
};

const SENSITIVE_KEY_PATTERN =
  /(pass|password|secret|token|otp|hash|apikey|api_key|accesskey|access_key|privatekey|private_key|authorization|cookie|credential)/i;

const MAX_REDACT_DEPTH = 8;

function redactValue(value: unknown, depth: number): unknown {
  if (depth > MAX_REDACT_DEPTH) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactValue(v, depth + 1);
      }
    }
    return out;
  }

  if (typeof value === "string" && value.startsWith("enc:v1:")) {
    return "[REDACTED]";
  }

  return value;
}

/**
 * Mandatory secret scrubber (`BR-5.4.1`):
 * Strips/redacts any nested field whose key contains `password`, `secret`, `token`,
 * `otp`, `hash`, `accessKey`, `authorization`, etc. BEFORE writing to `cic_license.audit_logs`.
 */
export function redactSensitiveAuditFields(
  input: Record<string, unknown> | undefined | null,
): Record<string, unknown> {
  if (!input || typeof input !== "object") return {};
  return redactValue(input, 0) as Record<string, unknown>;
}

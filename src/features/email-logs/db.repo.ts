import "server-only";
import { dbExec, dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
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

interface EmailLogDbRow {
  id: string;
  customer_id: string | null;
  template_id: string | null;
  alert_rule_id: string | null;
  recipient_to: string;
  recipient_cc: string | null;
  subject: string;
  body_html: string;
  trigger_type: string;
  trigger_milestone_days: number | null;
  status: string;
  retry_count: number;
  error_message: string | null;
  sent_at: Date | string | null;
  created_at: Date | string;
}

interface EmailAlertDispatchDbRow {
  id: string;
  license_key_id: string;
  alert_rule_id: string;
  target_date: Date | string;
  email_log_id: string;
  created_at: Date | string;
}

function toIsoOrNull(val: Date | string | null): string | null {
  if (val === null) return null;
  return val instanceof Date ? val.toISOString() : val;
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function toEmailLog(row: EmailLogDbRow): EmailLog {
  const parsed = EmailLogSchema.parse({
    id: row.id,
    customerId: row.customer_id,
    templateId: row.template_id,
    alertRuleId: row.alert_rule_id,
    recipientTo: row.recipient_to,
    recipientCc: row.recipient_cc,
    subject: row.subject,
    bodyHtml: row.body_html,
    triggerType: row.trigger_type,
    triggerMilestoneDays: row.trigger_milestone_days,
    status: row.status,
    retryCount: row.retry_count,
    errorMessage: row.error_message,
    sentAt: toIsoOrNull(row.sent_at),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  });
  if (!parsed.bodyHtml.trimStart().startsWith("<!DOCTYPE html>")) {
    return {
      ...parsed,
      bodyHtml: renderCicEmailWrapper(parsed.subject, parsed.bodyHtml),
    };
  }
  return parsed;
}

function toDispatch(row: EmailAlertDispatchDbRow): EmailAlertDispatch {
  const targetDate =
    row.target_date instanceof Date
      ? row.target_date.toISOString().slice(0, 10)
      : row.target_date.slice(0, 10);
  return EmailAlertDispatchSchema.parse({
    id: row.id,
    licenseKeyId: row.license_key_id,
    alertRuleId: row.alert_rule_id,
    targetDate,
    emailLogId: row.email_log_id,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  });
}

export class DbEmailLogRepository implements EmailLogRepository {
  async findAll(filter?: EmailLogFilter, limit = 200): Promise<EmailLog[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.status && filter.status !== "all") {
      params.push(filter.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filter?.triggerType && filter.triggerType !== "all") {
      params.push(filter.triggerType);
      conditions.push(`trigger_type = $${params.length}`);
    }
    if (filter?.customerId) {
      params.push(filter.customerId);
      conditions.push(`customer_id = $${params.length}`);
    }
    if (filter?.fromDate) {
      params.push(`${filter.fromDate}T00:00:00+07:00`);
      conditions.push(`created_at >= $${params.length}::timestamptz`);
    }
    if (filter?.toDate) {
      params.push(`${filter.toDate}T23:59:59+07:00`);
      conditions.push(`created_at <= $${params.length}::timestamptz`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(recipient_to ILIKE ${p} OR COALESCE(recipient_cc, '') ILIKE ${p} OR subject ILIKE ${p} OR COALESCE(error_message, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    params.push(limit);
    const res = await dbQuery<EmailLogDbRow>(
      `SELECT *
       FROM cic_license.email_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return res.rows.map(toEmailLog);
  }

  async findById(id: string): Promise<EmailLog | null> {
    const row = await dbQueryOne<EmailLogDbRow>(
      "SELECT * FROM cic_license.email_logs WHERE id = $1",
      [id],
    );
    return row ? toEmailLog(row) : null;
  }

  async createWithDispatches(
    entry: CreateEmailLogEntry,
    dispatches: DispatchKeyRef[] = [],
  ): Promise<EmailLog> {
    return withDbTransaction(async () => {
      const status = entry.status ?? "pending";
      const logRow = await dbQueryOne<EmailLogDbRow>(
        `INSERT INTO cic_license.email_logs
          (customer_id, template_id, alert_rule_id, recipient_to, recipient_cc, subject,
           body_html, trigger_type, trigger_milestone_days, status, retry_count, error_message, sent_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,0,$11,CASE WHEN $10 = 'sent' THEN NOW() ELSE NULL END)
         RETURNING *`,
        [
          entry.customerId,
          entry.templateId,
          entry.alertRuleId,
          entry.recipientTo,
          entry.recipientCc,
          entry.subject,
          entry.bodyHtml,
          entry.triggerType,
          entry.triggerMilestoneDays,
          status,
          entry.errorMessage ?? null,
        ],
      );
      if (!logRow) {
        throw new Error("Không thể ghi nhận bản ghi nhật ký email.");
      }

      for (const ref of dispatches) {
        try {
          await dbExec(
            `INSERT INTO cic_license.email_alert_dispatches
              (license_key_id, alert_rule_id, target_date, email_log_id)
             VALUES ($1, $2, $3::date, $4)`,
            [ref.licenseKeyId, ref.alertRuleId, ref.targetDate, logRow.id],
          );
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            throw new Error(
              `Key ${ref.licenseKeyId} đã được ghi nhận gửi mốc này cho ngày ${ref.targetDate}.`,
            );
          }
          throw err;
        }
      }

      return toEmailLog(logRow);
    });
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
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi nhật ký email.");
    }

    const row = await dbQueryOne<EmailLogDbRow>(
      `UPDATE cic_license.email_logs
       SET status = $1,
           retry_count = $2,
           error_message = $3,
           sent_at = $4::timestamptz,
           subject = $5,
           recipient_to = $6
       WHERE id = $7
       RETURNING *`,
      [
        patch.status,
        patch.retryCount ?? existing.retryCount,
        patch.errorMessage,
        patch.sentAt !== undefined ? patch.sentAt : existing.sentAt,
        patch.subject ?? existing.subject,
        patch.recipientTo ?? existing.recipientTo,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản ghi nhật ký email.");
    }
    return toEmailLog(row);
  }

  async hasDispatch(ref: DispatchKeyRef): Promise<boolean> {
    const row = await dbQueryOne<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1
         FROM cic_license.email_alert_dispatches
         WHERE license_key_id = $1
           AND alert_rule_id = $2
           AND target_date = $3::date
       ) AS exists`,
      [ref.licenseKeyId, ref.alertRuleId, ref.targetDate],
    );
    return Boolean(row?.exists);
  }

  async listDispatches(): Promise<EmailAlertDispatch[]> {
    const res = await dbQuery<EmailAlertDispatchDbRow>(
      `SELECT *
       FROM cic_license.email_alert_dispatches
       ORDER BY created_at DESC`,
    );
    return res.rows.map(toDispatch);
  }

  async deleteLogAndDispatches(id: string): Promise<void> {
    // ON DELETE CASCADE cleans linked email_alert_dispatches atomically
    await dbExec("DELETE FROM cic_license.email_logs WHERE id = $1", [id]);
  }
}

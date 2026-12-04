import "server-only";
import { dbExec, dbQuery, dbQueryOne } from "@/lib/db/pool";
import {
  AlertRuleSchema,
  DuplicateAlertRuleError,
  type AlertRule,
} from "./schema";
import type { AlertRuleRepository, AlertRuleWritePayload } from "./repository";

interface AlertRuleDbRow {
  id: string;
  name: string;
  rule_type: string;
  offset_days: number;
  template_id: string;
  notify_customer: boolean;
  notify_sale_owner: boolean;
  cc_emails: string | null;
  is_active: boolean;
  updated_at: Date | string;
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function toAlertRule(row: AlertRuleDbRow): AlertRule {
  return AlertRuleSchema.parse({
    id: row.id,
    name: row.name,
    ruleType: row.rule_type,
    offsetDays: row.offset_days,
    templateId: row.template_id,
    notifyCustomer: row.notify_customer,
    notifySaleOwner: row.notify_sale_owner,
    ccEmails: row.cc_emails,
    isActive: row.is_active,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbAlertRuleRepository implements AlertRuleRepository {
  async findAll(): Promise<AlertRule[]> {
    const res = await dbQuery<AlertRuleDbRow>(
      `SELECT *
       FROM cic_license.alert_rules
       ORDER BY
         CASE WHEN rule_type = 'before_or_after_expiry' THEN 0 ELSE 1 END ASC,
         offset_days ASC`,
    );
    return res.rows.map(toAlertRule);
  }

  async findById(id: string): Promise<AlertRule | null> {
    const row = await dbQueryOne<AlertRuleDbRow>(
      "SELECT * FROM cic_license.alert_rules WHERE id = $1",
      [id],
    );
    return row ? toAlertRule(row) : null;
  }

  async create(input: AlertRuleWritePayload): Promise<AlertRule> {
    try {
      const row = await dbQueryOne<AlertRuleDbRow>(
        `INSERT INTO cic_license.alert_rules
          (name, rule_type, offset_days, template_id, notify_customer, notify_sale_owner, cc_emails, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          input.name,
          input.ruleType,
          input.offsetDays,
          input.templateId,
          input.notifyCustomer,
          input.notifySaleOwner,
          input.ccEmails,
          input.isActive,
        ],
      );
      if (!row) {
        throw new Error("Không thể tạo cấu hình lịch nhắc hạn mới.");
      }
      return toAlertRule(row);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new DuplicateAlertRuleError(input.ruleType, input.offsetDays);
      }
      throw err;
    }
  }

  async update(id: string, input: AlertRuleWritePayload): Promise<AlertRule> {
    try {
      const row = await dbQueryOne<AlertRuleDbRow>(
        `UPDATE cic_license.alert_rules
         SET name = $1,
             rule_type = $2,
             offset_days = $3,
             template_id = $4,
             notify_customer = $5,
             notify_sale_owner = $6,
             cc_emails = $7,
             is_active = $8,
             updated_at = NOW()
         WHERE id = $9
         RETURNING *`,
        [
          input.name,
          input.ruleType,
          input.offsetDays,
          input.templateId,
          input.notifyCustomer,
          input.notifySaleOwner,
          input.ccEmails,
          input.isActive,
          id,
        ],
      );
      if (!row) {
        throw new Error("Không tìm thấy cấu hình lịch nhắc hạn.");
      }
      return toAlertRule(row);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new DuplicateAlertRuleError(input.ruleType, input.offsetDays);
      }
      throw err;
    }
  }

  async delete(id: string): Promise<void> {
    const affected = await dbExec(
      "DELETE FROM cic_license.alert_rules WHERE id = $1",
      [id],
    );
    if (affected === 0) {
      throw new Error("Không tìm thấy cấu hình lịch nhắc để xóa.");
    }
  }
}

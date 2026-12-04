import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import {
  AuditLogSchema,
  redactSensitiveAuditFields,
  type AuditLog,
  type AuditLogFilter,
  type CreateAuditLogInput,
} from "./schema";
import type { AuditLogRepository } from "./repository";

interface AuditLogDbRow {
  id: string;
  actor_type: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  diff_summary: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: Date | string;
}

function toAuditLog(row: AuditLogDbRow): AuditLog {
  return AuditLogSchema.parse({
    id: row.id,
    actorType: row.actor_type,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    diffSummary: row.diff_summary ?? {},
    ipAddress: row.ip_address,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  });
}

/**
 * Strictly Immutable PostgreSQL Repository for `cic_license.audit_logs` (`BR-5.4.2`).
 * Append-only (`INSERT` + `SELECT`), auto-redacting sensitive keys (`BR-5.4.1`).
 */
export class DbAuditLogRepository implements AuditLogRepository {
  async findAll(filter?: AuditLogFilter): Promise<AuditLog[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.actorType && filter.actorType !== "all") {
      params.push(filter.actorType);
      conditions.push(`actor_type = $${params.length}`);
    }
    if (filter?.action && filter.action !== "all") {
      params.push(filter.action);
      conditions.push(`action = $${params.length}`);
    }
    if (filter?.entityType && filter.entityType !== "all") {
      params.push(filter.entityType);
      conditions.push(`entity_type = $${params.length}`);
    }
    if (filter?.dateFrom) {
      params.push(filter.dateFrom);
      conditions.push(
        `(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= $${params.length}::date`,
      );
    }
    if (filter?.dateTo) {
      params.push(filter.dateTo);
      conditions.push(
        `(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= $${params.length}::date`,
      );
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(COALESCE(actor_name, '') ILIKE ${p} OR action ILIKE ${p} OR entity_type ILIKE ${p} OR COALESCE(entity_id, '') ILIKE ${p} OR COALESCE(ip_address, '') ILIKE ${p} OR diff_summary::text ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = filter?.limit ?? 200;
    params.push(limit);

    const res = await dbQuery<AuditLogDbRow>(
      `SELECT *
       FROM cic_license.audit_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return res.rows.map(toAuditLog);
  }

  async findById(id: string): Promise<AuditLog | null> {
    const row = await dbQueryOne<AuditLogDbRow>(
      "SELECT * FROM cic_license.audit_logs WHERE id = $1",
      [id],
    );
    return row ? toAuditLog(row) : null;
  }

  async create(input: CreateAuditLogInput): Promise<AuditLog> {
    const redactedDiff = redactSensitiveAuditFields(input.diffSummary);
    const row = await dbQueryOne<AuditLogDbRow>(
      `INSERT INTO cic_license.audit_logs
        (actor_type, actor_id, actor_name, action, entity_type, entity_id, diff_summary, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
       RETURNING *`,
      [
        input.actorType,
        input.actorId ?? null,
        input.actorName ?? null,
        input.action,
        input.entityType,
        input.entityId ?? null,
        JSON.stringify(redactedDiff),
        input.ipAddress ?? null,
      ],
    );
    if (!row) {
      throw new Error("Không thể ghi nhật ký Audit mới.");
    }
    return toAuditLog(row);
  }
}

import "server-only";
import type { AuditLog, AuditLogFilter, CreateAuditLogInput } from "./schema";
import type { AuditLogRepository } from "./repository";

/**
 * PostgreSQL Repository stub for `cic_license.audit_logs` (wired to shared `pg` pool in Mốc 5.4B).
 * Strictly append-only (`INSERT` + `SELECT`), strictly schema-isolated in `cic_license.*`.
 */
export class DbAuditLogRepository implements AuditLogRepository {
  async findAll(_filter?: AuditLogFilter): Promise<AuditLog[]> {
    throw new Error(
      "DbAuditLogRepository requires DATA_SOURCE=db with PostgreSQL pool initialized in Phase 5.4B.",
    );
  }

  async findById(_id: string): Promise<AuditLog | null> {
    throw new Error(
      "DbAuditLogRepository requires DATA_SOURCE=db with PostgreSQL pool initialized in Phase 5.4B.",
    );
  }

  async create(_input: CreateAuditLogInput): Promise<AuditLog> {
    throw new Error(
      "DbAuditLogRepository requires DATA_SOURCE=db with PostgreSQL pool initialized in Phase 5.4B.",
    );
  }
}

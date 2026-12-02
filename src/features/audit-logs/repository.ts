import type { AuditLog, AuditLogFilter, CreateAuditLogInput } from "./schema";

/**
 * Strictly Immutable Audit Log Repository (`BR-5.4.2`):
 * Exposes ONLY read + append operations — ZERO update or delete methods by design.
 */
export interface AuditLogRepository {
  findAll(filter?: AuditLogFilter): Promise<AuditLog[]>;
  findById(id: string): Promise<AuditLog | null>;
  create(input: CreateAuditLogInput): Promise<AuditLog>;
}

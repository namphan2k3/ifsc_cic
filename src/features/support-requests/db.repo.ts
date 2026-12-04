import "server-only";
import { dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import {
  DuplicateActiveTicketError,
  SupportRequestSchema,
  type CreateSupportRequestRecord,
  type SupportRequest,
  type SupportRequestStatus,
  type SupportRequestType,
} from "./schema";
import type {
  SupportRequestFilter,
  SupportRequestRepository,
} from "./repository";

export interface SupportRequestDbRow {
  id: string;
  ticket_code: string;
  customer_id: string;
  contact_id: string | null;
  license_key_id: string | null;
  request_type: string;
  subject: string;
  description: string;
  old_pc_info: string | null;
  new_pc_info: string | null;
  status: string;
  admin_reply: string | null;
  handled_by: string | null;
  resolved_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function toIsoOrNull(val: string | Date | null): string | null {
  if (!val) return null;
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

export function mapRowToSupportRequest(row: SupportRequestDbRow): SupportRequest {
  return SupportRequestSchema.parse({
    id: row.id,
    ticketCode: row.ticket_code,
    customerId: row.customer_id,
    contactId: row.contact_id,
    licenseKeyId: row.license_key_id,
    requestType: row.request_type,
    subject: row.subject,
    description: row.description,
    oldPcInfo: row.old_pc_info,
    newPcInfo: row.new_pc_info,
    status: row.status,
    adminReply: row.admin_reply,
    handledBy: row.handled_by,
    resolvedAt: toIsoOrNull(row.resolved_at),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbSupportRequestRepository implements SupportRequestRepository {
  async findAll(filter?: SupportRequestFilter): Promise<SupportRequest[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.customerId) {
      params.push(filter.customerId);
      conditions.push(`customer_id = $${params.length}`);
    }
    if (filter?.status && filter.status !== "all") {
      params.push(filter.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filter?.requestType && filter.requestType !== "all") {
      params.push(filter.requestType);
      conditions.push(`request_type = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<SupportRequestDbRow>(
      `SELECT *
       FROM cic_license.support_requests
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(mapRowToSupportRequest);
  }

  async findById(id: string): Promise<SupportRequest | null> {
    const row = await dbQueryOne<SupportRequestDbRow>(
      "SELECT * FROM cic_license.support_requests WHERE id = $1",
      [id],
    );
    return row ? mapRowToSupportRequest(row) : null;
  }

  async findActiveByKeyAndType(
    licenseKeyId: string,
    requestType: SupportRequestType,
  ): Promise<SupportRequest | null> {
    const row = await dbQueryOne<SupportRequestDbRow>(
      `SELECT *
       FROM cic_license.support_requests
       WHERE license_key_id = $1
         AND request_type = $2
         AND status IN ('open', 'processing')
       LIMIT 1`,
      [licenseKeyId, requestType],
    );
    return row ? mapRowToSupportRequest(row) : null;
  }

  async countOpenByCustomer(customerId: string): Promise<number> {
    const row = await dbQueryOne<{ cnt: string }>(
      `SELECT COUNT(*)::TEXT AS cnt
       FROM cic_license.support_requests
       WHERE customer_id = $1 AND status IN ('open', 'processing')`,
      [customerId],
    );
    return Number.parseInt(row?.cnt ?? "0", 10) || 0;
  }

  async create(entry: CreateSupportRequestRecord): Promise<SupportRequest> {
    return withDbTransaction(async () => {
      if (entry.licenseKeyId) {
        const dup = await this.findActiveByKeyAndType(
          entry.licenseKeyId,
          entry.requestType,
        );
        if (dup) {
          throw new DuplicateActiveTicketError(dup.id, dup.ticketCode);
        }
      }

      const year = new Date().getUTCFullYear();
      const prefix = `YC-${year}-`;
      await dbQuery("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `cic_license_ticket_${year}`,
      ]);

      const maxRow = await dbQueryOne<{ max_seq: string | null }>(
        `SELECT MAX(SUBSTRING(ticket_code FROM ${prefix.length + 1})::INT)::TEXT AS max_seq
         FROM cic_license.support_requests
         WHERE ticket_code ~ $1`,
        [`^YC-${year}-[0-9]+$`],
      );
      const nextSeq = (Number.parseInt(maxRow?.max_seq ?? "0", 10) || 0) + 1;
      const ticketCode = `${prefix}${String(nextSeq).padStart(4, "0")}`;

      try {
        const row = await dbQueryOne<SupportRequestDbRow>(
          `INSERT INTO cic_license.support_requests
            (ticket_code, customer_id, contact_id, license_key_id, request_type,
             subject, description, old_pc_info, new_pc_info, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'open')
           RETURNING *`,
          [
            ticketCode,
            entry.customerId,
            entry.contactId,
            entry.licenseKeyId,
            entry.requestType,
            entry.subject,
            entry.description,
            entry.oldPcInfo,
            entry.newPcInfo,
          ],
        );
        if (!row) {
          throw new Error("Không thể tạo yêu cầu hỗ trợ mới.");
        }
        return mapRowToSupportRequest(row);
      } catch (err) {
        if (isPgUniqueViolation(err) && entry.licenseKeyId) {
          const dup = await this.findActiveByKeyAndType(
            entry.licenseKeyId,
            entry.requestType,
          );
          throw new DuplicateActiveTicketError(
            dup?.id ?? "existing",
            dup?.ticketCode ?? "Đang xử lý",
          );
        }
        throw err;
      }
    });
  }

  async closeByPortal(id: string, customerId: string): Promise<SupportRequest> {
    const existing = await this.findById(id);
    if (!existing || existing.customerId !== customerId) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ thuộc đơn vị của bạn.");
    }
    if (existing.status !== "open" && existing.status !== "resolved") {
      throw new Error(
        "Chỉ có thể đóng yêu cầu khi đang ở trạng thái Mới tiếp nhận hoặc Đã xử lý.",
      );
    }

    const row = await dbQueryOne<SupportRequestDbRow>(
      `UPDATE cic_license.support_requests
       SET status = 'closed', updated_at = NOW()
       WHERE id = $1 AND customer_id = $2
       RETURNING *`,
      [id, customerId],
    );
    if (!row) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ thuộc đơn vị của bạn.");
    }
    return mapRowToSupportRequest(row);
  }

  async updateByAdmin(
    id: string,
    patch: {
      status: SupportRequestStatus;
      adminReply: string | null;
      handledBy: string;
      resolvedAt: string | null;
    },
  ): Promise<SupportRequest> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ.");
    }

    const row = await dbQueryOne<SupportRequestDbRow>(
      `UPDATE cic_license.support_requests
       SET status = $1,
           admin_reply = $2,
           handled_by = $3,
           resolved_at = $4::timestamptz,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        patch.status,
        patch.adminReply !== null ? patch.adminReply : existing.adminReply,
        patch.handledBy,
        patch.resolvedAt ?? existing.resolvedAt,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ.");
    }
    return mapRowToSupportRequest(row);
  }
}

import "server-only";
import {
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
  async findAll(_filter?: SupportRequestFilter): Promise<SupportRequest[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<SupportRequest | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findActiveByKeyAndType(
    _licenseKeyId: string,
    _requestType: SupportRequestType,
  ): Promise<SupportRequest | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async countOpenByCustomer(_customerId: string): Promise<number> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_entry: CreateSupportRequestRecord): Promise<SupportRequest> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async closeByPortal(_id: string, _customerId: string): Promise<SupportRequest> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async updateByAdmin(
    _id: string,
    _patch: {
      status: SupportRequestStatus;
      adminReply: string | null;
      handledBy: string;
      resolvedAt: string | null;
    },
  ): Promise<SupportRequest> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

import "server-only";
import {
  HandoverDocumentSchema,
  type CreateHandoverDocRecord,
  type CustomerLegalSnapshot,
  type HandoverDocType,
  type HandoverDocument,
  type SnapshotLineItem,
} from "./schema";
import type {
  HandoverDocFilter,
  HandoverDocumentRepository,
} from "./repository";

export interface HandoverDocumentDbRow {
  id: string;
  doc_type: string;
  doc_number: string;
  verification_code: string;
  customer_id: string;
  contract_id: string | null;
  issue_place: string;
  issue_date: Date | string;
  legal_bases_json: string[];
  sender_rep_name: string;
  sender_rep_title: string;
  sender_auth_note: string | null;
  receiver_rep_name: string | null;
  receiver_rep_title: string | null;
  receiver_it_contact: string | null;
  key_display_mode: string;
  copies_count: number;
  bilingual_mode: boolean;
  items_snapshot: SnapshotLineItem[];
  license_key_ids: string[];
  doc_status: string;
  revoked_reason: string | null;
  revoked_at: Date | string | null;
  replaces_doc_id: string | null;
  created_by: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export function toHandoverDocument(
  row: HandoverDocumentDbRow,
  customerSnapshot: CustomerLegalSnapshot,
  contractCodeSnapshot: string | null = null,
  contractSignedDateSnapshot: string | null = null,
): HandoverDocument {
  return HandoverDocumentSchema.parse({
    id: row.id,
    docType: row.doc_type,
    docNumber: row.doc_number,
    verificationCode: row.verification_code,
    customerId: row.customer_id,
    contractId: row.contract_id,
    contractCodeSnapshot,
    contractSignedDateSnapshot,
    issuePlace: row.issue_place,
    issueDate:
      row.issue_date instanceof Date
        ? row.issue_date.toISOString().slice(0, 10)
        : row.issue_date.slice(0, 10),
    legalBasesJson: row.legal_bases_json ?? [],
    senderRepName: row.sender_rep_name,
    senderRepTitle: row.sender_rep_title,
    senderAuthNote: row.sender_auth_note,
    receiverRepName: row.receiver_rep_name,
    receiverRepTitle: row.receiver_rep_title,
    receiverItContact: row.receiver_it_contact,
    customerSnapshot,
    keyDisplayMode: row.key_display_mode,
    copiesCount: row.copies_count,
    bilingualMode: row.bilingual_mode,
    itemsSnapshot: row.items_snapshot ?? [],
    licenseKeyIds: row.license_key_ids ?? [],
    docStatus: row.doc_status,
    revokedReason: row.revoked_reason,
    revokedAt:
      row.revoked_at instanceof Date ? row.revoked_at.toISOString() : row.revoked_at,
    replacesDocId: row.replaces_doc_id,
    createdBy: row.created_by,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbHandoverDocumentRepository implements HandoverDocumentRepository {
  async findAll(_filter?: HandoverDocFilter): Promise<HandoverDocument[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<HandoverDocument | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByVerificationCode(_code: string): Promise<HandoverDocument | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async getNextSequenceNumber(_year: number, _docType: HandoverDocType): Promise<number> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_record: CreateHandoverDocRecord): Promise<HandoverDocument> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async revoke(_id: string, _reason: string): Promise<HandoverDocument> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

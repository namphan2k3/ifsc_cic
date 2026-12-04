import "server-only";
import { dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import { formatNd30DocNumber } from "@/lib/nd30-format";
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
  contract_code_snapshot: string | null;
  contract_signed_date_snapshot: string | null;
  issue_place: string;
  issue_date: Date | string;
  legal_bases_json: string[];
  sender_rep_name: string;
  sender_rep_title: string;
  sender_auth_note: string | null;
  receiver_rep_name: string | null;
  receiver_rep_title: string | null;
  receiver_it_contact: string | null;
  customer_snapshot: CustomerLegalSnapshot | null;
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

function getDocSuffix(docType: HandoverDocType): "BBBG-CIC" | "GXN-CIC" {
  return docType === "handover_minute" ? "BBBG-CIC" : "GXN-CIC";
}

function toIsoOrNull(val: Date | string | null): string | null {
  if (val === null) return null;
  return val instanceof Date ? val.toISOString() : val;
}

export function toHandoverDocument(row: HandoverDocumentDbRow): HandoverDocument {
  const snapshot: CustomerLegalSnapshot = row.customer_snapshot ?? {
    companyName: "",
    taxCode: "",
    address: null,
    phone: null,
  };

  return HandoverDocumentSchema.parse({
    id: row.id,
    docType: row.doc_type,
    docNumber: row.doc_number,
    verificationCode: row.verification_code,
    customerId: row.customer_id,
    contractId: row.contract_id,
    contractCodeSnapshot: row.contract_code_snapshot,
    contractSignedDateSnapshot: row.contract_signed_date_snapshot,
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
    customerSnapshot: snapshot,
    keyDisplayMode: row.key_display_mode,
    copiesCount: row.copies_count,
    bilingualMode: row.bilingual_mode,
    itemsSnapshot: row.items_snapshot ?? [],
    licenseKeyIds: row.license_key_ids ?? [],
    docStatus: row.doc_status,
    revokedReason: row.revoked_reason,
    revokedAt: toIsoOrNull(row.revoked_at),
    replacesDocId: row.replaces_doc_id,
    createdBy: row.created_by,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbHandoverDocumentRepository implements HandoverDocumentRepository {
  async findAll(filter?: HandoverDocFilter): Promise<HandoverDocument[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.docType && filter.docType !== "all") {
      params.push(filter.docType);
      conditions.push(`doc_type = $${params.length}`);
    }
    if (filter?.docStatus && filter.docStatus !== "all") {
      params.push(filter.docStatus);
      conditions.push(`doc_status = $${params.length}`);
    }
    if (filter?.customerId) {
      params.push(filter.customerId);
      conditions.push(`customer_id = $${params.length}`);
    }
    if (filter?.contractId) {
      params.push(filter.contractId);
      conditions.push(`contract_id = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(doc_number ILIKE ${p} OR verification_code ILIKE ${p} OR COALESCE(contract_code_snapshot, '') ILIKE ${p} OR COALESCE(customer_snapshot->>'companyName', '') ILIKE ${p} OR COALESCE(customer_snapshot->>'taxCode', '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<HandoverDocumentDbRow>(
      `SELECT *
       FROM cic_license.handover_documents
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(toHandoverDocument);
  }

  async findById(id: string): Promise<HandoverDocument | null> {
    const row = await dbQueryOne<HandoverDocumentDbRow>(
      "SELECT * FROM cic_license.handover_documents WHERE id = $1",
      [id],
    );
    return row ? toHandoverDocument(row) : null;
  }

  async findByVerificationCode(code: string): Promise<HandoverDocument | null> {
    const row = await dbQueryOne<HandoverDocumentDbRow>(
      `SELECT *
       FROM cic_license.handover_documents
       WHERE UPPER(verification_code) = UPPER($1)
       LIMIT 1`,
      [code.trim()],
    );
    return row ? toHandoverDocument(row) : null;
  }

  async getNextSequenceNumber(year: number, docType: HandoverDocType): Promise<number> {
    const suffix = getDocSuffix(docType);
    const pattern = `^([0-9]+)/${year}/${suffix}$`;
    const row = await dbQueryOne<{ max_seq: string | null }>(
      `SELECT MAX(SUBSTRING(doc_number FROM '^([0-9]+)/')::INT)::TEXT AS max_seq
       FROM cic_license.handover_documents
       WHERE doc_type = $1 AND doc_number ~ $2`,
      [docType, pattern],
    );
    return (Number.parseInt(row?.max_seq ?? "0", 10) || 0) + 1;
  }

  async create(record: CreateHandoverDocRecord): Promise<HandoverDocument> {
    return withDbTransaction(async () => {
      const suffix = getDocSuffix(record.docType);
      // Transaction-scoped advisory lock guarantees zero duplicate doc_number under concurrency
      await dbQuery("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `cic_license_doc_${record.issueYear}_${record.docType}`,
      ]);

      const nextSeq = await this.getNextSequenceNumber(record.issueYear, record.docType);
      const docNumber = formatNd30DocNumber(nextSeq, record.issueYear, suffix);

      const row = await dbQueryOne<HandoverDocumentDbRow>(
        `INSERT INTO cic_license.handover_documents
          (doc_type, doc_number, verification_code, customer_id, contract_id,
           contract_code_snapshot, contract_signed_date_snapshot, issue_place, issue_date,
           legal_bases_json, sender_rep_name, sender_rep_title, sender_auth_note,
           receiver_rep_name, receiver_rep_title, receiver_it_contact, customer_snapshot,
           key_display_mode, copies_count, bilingual_mode, items_snapshot, license_key_ids,
           doc_status, revoked_reason, revoked_at, replaces_doc_id, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::jsonb,$11,$12,$13,$14,$15,$16,$17::jsonb,
                 $18,$19,$20,$21::jsonb,$22::uuid[],$23,$24,$25::timestamptz,$26,$27)
         RETURNING *`,
        [
          record.docType,
          docNumber,
          record.verificationCode,
          record.customerId,
          record.contractId,
          record.contractCodeSnapshot,
          record.contractSignedDateSnapshot,
          record.issuePlace,
          record.issueDate,
          JSON.stringify(record.legalBasesJson),
          record.senderRepName,
          record.senderRepTitle,
          record.senderAuthNote,
          record.receiverRepName,
          record.receiverRepTitle,
          record.receiverItContact,
          JSON.stringify(record.customerSnapshot),
          record.keyDisplayMode,
          record.copiesCount,
          record.bilingualMode,
          JSON.stringify(record.itemsSnapshot),
          record.licenseKeyIds,
          record.docStatus,
          record.revokedReason,
          record.revokedAt,
          record.replacesDocId,
          record.createdBy,
        ],
      );
      if (!row) {
        throw new Error("Không thể phát hành văn bản pháp lý mới.");
      }
      return toHandoverDocument(row);
    });
  }

  async revoke(id: string, reason: string): Promise<HandoverDocument> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy văn bản pháp lý cần thu hồi.");
    }
    if (existing.docStatus === "revoked") {
      throw new Error("Văn bản này đã bị thu hồi trước đó.");
    }

    const row = await dbQueryOne<HandoverDocumentDbRow>(
      `UPDATE cic_license.handover_documents
       SET doc_status = 'revoked',
           revoked_reason = $1,
           revoked_at = NOW(),
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [reason.trim(), id],
    );
    if (!row) {
      throw new Error("Không tìm thấy văn bản pháp lý cần thu hồi.");
    }
    return toHandoverDocument(row);
  }
}

import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/handover-documents.json";
import { formatNd30DocNumber } from "@/lib/nd30-format";
import {
  HandoverDocumentSchema,
  type CreateHandoverDocRecord,
  type HandoverDocType,
  type HandoverDocument,
} from "./schema";
import type {
  HandoverDocFilter,
  HandoverDocumentRepository,
} from "./repository";

const globalForHandoverDocs = globalThis as typeof globalThis & {
  __cicLicenseHandoverDocsStore?: HandoverDocument[];
};

function loadStore(): HandoverDocument[] {
  if (!globalForHandoverDocs.__cicLicenseHandoverDocsStore) {
    globalForHandoverDocs.__cicLicenseHandoverDocsStore = (seedData as unknown[]).map(
      (row) => HandoverDocumentSchema.parse(row),
    );
  }
  return globalForHandoverDocs.__cicLicenseHandoverDocsStore;
}

export function resetMockHandoverDocsStoreForTest(): void {
  globalForHandoverDocs.__cicLicenseHandoverDocsStore = undefined;
}

function getSuffix(docType: HandoverDocType) {
  return docType === "handover_minute" ? "BBBG-CIC" : "GXN-CIC";
}

function parseDocSequence(docNumber: string, year: number, docType: HandoverDocType): number {
  const suffix = getSuffix(docType);
  const regex = new RegExp(`^(\\d+)/${year}/${suffix}$`);
  const match = regex.exec(docNumber.trim());
  return match ? Number.parseInt(match[1] ?? "0", 10) : 0;
}

export class MockHandoverDocumentRepository implements HandoverDocumentRepository {
  async findAll(filter?: HandoverDocFilter): Promise<HandoverDocument[]> {
    const items = [...loadStore()];
    const q = filter?.search?.trim().toLowerCase();

    return items
      .filter((doc) => {
        if (filter?.docType && filter.docType !== "all" && doc.docType !== filter.docType) {
          return false;
        }
        if (
          filter?.docStatus &&
          filter.docStatus !== "all" &&
          doc.docStatus !== filter.docStatus
        ) {
          return false;
        }
        if (filter?.customerId && doc.customerId !== filter.customerId) {
          return false;
        }
        if (filter?.contractId && doc.contractId !== filter.contractId) {
          return false;
        }
        if (q) {
          const hit =
            doc.docNumber.toLowerCase().includes(q) ||
            doc.verificationCode.toLowerCase().includes(q) ||
            doc.customerSnapshot.companyName.toLowerCase().includes(q) ||
            doc.customerSnapshot.taxCode.toLowerCase().includes(q) ||
            (doc.contractCodeSnapshot?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findById(id: string): Promise<HandoverDocument | null> {
    return loadStore().find((d) => d.id === id) ?? null;
  }

  async findByVerificationCode(code: string): Promise<HandoverDocument | null> {
    const normalized = code.trim().toUpperCase();
    return (
      loadStore().find((d) => d.verificationCode.toUpperCase() === normalized) ?? null
    );
  }

  async getNextSequenceNumber(year: number, docType: HandoverDocType): Promise<number> {
    let maxSeq = 0;
    for (const doc of loadStore()) {
      if (doc.docType !== docType) continue;
      const seq = parseDocSequence(doc.docNumber, year, docType);
      if (seq > maxSeq) maxSeq = seq;
    }
    return maxSeq + 1;
  }

  async create(record: CreateHandoverDocRecord): Promise<HandoverDocument> {
    const store = loadStore();
    const nextSeq = await this.getNextSequenceNumber(record.issueYear, record.docType);
    const docNumber = formatNd30DocNumber(
      nextSeq,
      record.issueYear,
      getSuffix(record.docType),
    );
    const now = new Date().toISOString();

    const { issueYear: _ignoredYear, ...rest } = record;
    const created = HandoverDocumentSchema.parse({
      ...rest,
      id: randomUUID(),
      docNumber,
      createdAt: now,
      updatedAt: now,
    });

    store.unshift(created);
    return created;
  }

  async revoke(id: string, reason: string): Promise<HandoverDocument> {
    const store = loadStore();
    const idx = store.findIndex((d) => d.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy văn bản pháp lý cần thu hồi.");
    }
    if (existing.docStatus === "revoked") {
      throw new Error("Văn bản này đã bị thu hồi trước đó.");
    }

    const now = new Date().toISOString();
    const updated: HandoverDocument = {
      ...existing,
      docStatus: "revoked",
      revokedReason: reason.trim(),
      revokedAt: now,
      updatedAt: now,
    };
    store[idx] = updated;
    return updated;
  }
}

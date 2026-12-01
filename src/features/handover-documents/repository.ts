import type {
  CreateHandoverDocRecord,
  HandoverDocStatus,
  HandoverDocType,
  HandoverDocument,
} from "./schema";

export interface HandoverDocFilter {
  search?: string;
  docType?: HandoverDocType | "all";
  docStatus?: HandoverDocStatus | "all";
  customerId?: string;
  contractId?: string;
}

export interface HandoverDocumentRepository {
  findAll(filter?: HandoverDocFilter): Promise<HandoverDocument[]>;
  findById(id: string): Promise<HandoverDocument | null>;
  findByVerificationCode(code: string): Promise<HandoverDocument | null>;
  /**
   * Computes next sequence preview for `(year, docType)` (preview only; final number assigned atomically in `create`).
   */
  getNextSequenceNumber(year: number, docType: HandoverDocType): Promise<number>;
  /**
   * Atomically generates sequential NĐ 30 `docNumber` and inserts the immutable document snapshot.
   */
  create(record: CreateHandoverDocRecord): Promise<HandoverDocument>;
  revoke(id: string, reason: string): Promise<HandoverDocument>;
}

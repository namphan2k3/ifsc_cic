import "server-only";
import {
  KeyPoolItemSchema,
  type KeyPoolBatchInsertEntry,
  type KeyPoolFifoRequest,
  type KeyPoolItem,
} from "./schema";
import type { KeyPoolFilter, KeyPoolRepository } from "./repository";

export interface KeyPoolDbRow {
  id: string;
  product_id: string;
  key_code: string;
  version: string | null;
  license_type_label: string | null;
  pool_status: string;
  vendor_status: string;
  expired_at: Date | string | null;
  allocated_license_key_id: string | null;
  allocated_at: Date | string | null;
  imported_by: string | null;
  note: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/**
 * Concurrency-safe FIFO withdrawal query (`BD-08` & `BR-3.1.3`) ready for PostgreSQL Phase 5 (`T5.4`).
 * Locks only matching `in_stock` rows in `cic_license.key_pool` ordered by `created_at ASC`.
 */
export const KEY_POOL_FIFO_SELECT_SQL = `
  SELECT *
  FROM cic_license.key_pool
  WHERE product_id = $1
    AND pool_status = 'in_stock'
    AND ($2::TEXT IS NULL OR LOWER(COALESCE(version, '')) = LOWER($2))
    AND ($3::TEXT IS NULL OR LOWER(COALESCE(license_type_label, '')) = LOWER($3))
  ORDER BY created_at ASC
  LIMIT $4
  FOR UPDATE SKIP LOCKED
`;

export function toKeyPoolItem(row: KeyPoolDbRow): KeyPoolItem {
  return KeyPoolItemSchema.parse({
    id: row.id,
    productId: row.product_id,
    keyCode: row.key_code,
    version: row.version,
    licenseTypeLabel: row.license_type_label,
    poolStatus: row.pool_status,
    vendorStatus: row.vendor_status,
    expiredAt:
      row.expired_at instanceof Date ? row.expired_at.toISOString() : row.expired_at,
    allocatedLicenseKeyId: row.allocated_license_key_id,
    allocatedAt:
      row.allocated_at instanceof Date ? row.allocated_at.toISOString() : row.allocated_at,
    importedBy: row.imported_by,
    note: row.note,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbKeyPoolRepository implements KeyPoolRepository {
  async findAll(_filter?: KeyPoolFilter): Promise<KeyPoolItem[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<KeyPoolItem | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findActiveCanonicalCodes(_canonicalCodes: string[]): Promise<Set<string>> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async createBatch(_entries: KeyPoolBatchInsertEntry[]): Promise<KeyPoolItem[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async updateNote(_id: string, _note: string | null): Promise<KeyPoolItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async retire(_id: string, _note?: string | null): Promise<KeyPoolItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async withdrawFifo(
    _request: KeyPoolFifoRequest,
    _allocateToLicenseKeyId?: string | null,
  ): Promise<KeyPoolItem[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async markAllocated(_id: string, _licenseKeyId: string): Promise<KeyPoolItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async returnToPoolByLicenseKeyId(_licenseKeyId: string): Promise<KeyPoolItem | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async updateVendorCheckResult(
    _id: string,
    _patch: { vendorStatus: KeyPoolItem["vendorStatus"]; expiredAt?: string | null },
  ): Promise<KeyPoolItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

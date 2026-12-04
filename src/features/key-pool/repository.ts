import type {
  KeyPoolBatchInsertEntry,
  KeyPoolBulkUpdatePatch,
  KeyPoolFifoRequest,
  KeyPoolItem,
  KeyPoolStatus,
  KeyPoolVendorStatus,
} from "./schema";

export interface KeyPoolFilter {
  search?: string;
  productId?: string;
  status?: KeyPoolStatus | "all";
  version?: string;
}

export interface KeyPoolRepository {
  findAll(filter?: KeyPoolFilter): Promise<KeyPoolItem[]>;
  findById(id: string): Promise<KeyPoolItem | null>;
  /**
   * Returns active canonical (`UPPER(key_code)`) keys currently occupying the pool
   * (`pool_status <> 'retired'`), implementing the Partial Unique Index rule (`BR-3.1.2`).
   */
  findActiveCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>>;
  /**
   * Atomically inserts validated keys into `cic_license.key_pool` inside 1 transaction.
   */
  createBatch(entries: KeyPoolBatchInsertEntry[]): Promise<KeyPoolItem[]>;
  updateNote(id: string, note: string | null): Promise<KeyPoolItem>;
  retire(id: string, note?: string | null): Promise<KeyPoolItem>;
  /**
   * Atomically updates metadata (SKU, version, license type, expiry, note) for multiple `in_stock` rows.
   * Rejects the entire batch if any selected row is missing or not `in_stock`.
   */
  bulkUpdateInStock(
    ids: string[],
    patch: KeyPoolBulkUpdatePatch,
  ): Promise<KeyPoolItem[]>;
  /**
   * Atomically retires multiple `in_stock` rows inside 1 transaction (`BR-3.1.2` allows re-import afterward).
   */
  bulkRetireInStock(ids: string[], note?: string | null): Promise<KeyPoolItem[]>;
  /**
   * Atomically reserves `quantity` in-stock keys matching `(productId, version?, licenseTypeLabel?)`
   * ordered by `created_at ASC` (`FIFO` with `FOR UPDATE SKIP LOCKED` in PostgreSQL).
   */
  withdrawFifo(
    request: KeyPoolFifoRequest,
    allocateToLicenseKeyId?: string | null,
  ): Promise<KeyPoolItem[]>;
  /**
   * Marks a reserved pool row with its final `allocatedLicenseKeyId`.
   */
  markAllocated(id: string, licenseKeyId: string): Promise<KeyPoolItem>;
  /**
   * Returns an unactivated revoked key back to `in_stock` on the original `key_pool` row (`BD-10`).
   */
  returnToPoolByLicenseKeyId(licenseKeyId: string): Promise<KeyPoolItem | null>;
  updateVendorCheckResult(
    id: string,
    patch: { vendorStatus: KeyPoolVendorStatus; expiredAt?: string | null },
  ): Promise<KeyPoolItem>;
}

import "server-only";
import { dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import { canonicalKeyCode } from "@/lib/erp-seam";
import {
  KeyPoolItemSchema,
  type KeyPoolBatchInsertEntry,
  type KeyPoolBulkUpdatePatch,
  type KeyPoolFifoRequest,
  type KeyPoolItem,
  type KeyPoolVendorStatus,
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
 * Concurrency-safe FIFO withdrawal query (`BD-08` & `BR-3.1.3`).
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

function normalizeOptionalLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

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
  async findAll(filter?: KeyPoolFilter): Promise<KeyPoolItem[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.productId && filter.productId !== "all") {
      params.push(filter.productId);
      conditions.push(`product_id = $${params.length}`);
    }
    if (filter?.status && filter.status !== "all") {
      params.push(filter.status);
      conditions.push(`pool_status = $${params.length}`);
    }
    if (filter?.version && filter.version !== "all") {
      params.push(filter.version);
      conditions.push(`version = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(key_code ILIKE ${p} OR COALESCE(version, '') ILIKE ${p} OR COALESCE(license_type_label, '') ILIKE ${p} OR COALESCE(imported_by, '') ILIKE ${p} OR COALESCE(note, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<KeyPoolDbRow>(
      `SELECT *
       FROM cic_license.key_pool
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(toKeyPoolItem);
  }

  async findById(id: string): Promise<KeyPoolItem | null> {
    const row = await dbQueryOne<KeyPoolDbRow>(
      "SELECT * FROM cic_license.key_pool WHERE id = $1",
      [id],
    );
    return row ? toKeyPoolItem(row) : null;
  }

  async findActiveCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>> {
    if (canonicalCodes.length === 0) return new Set();
    const upperCodes = Array.from(new Set(canonicalCodes.map((c) => c.toUpperCase())));
    const res = await dbQuery<{ code_upper: string }>(
      `SELECT UPPER(key_code) AS code_upper
       FROM cic_license.key_pool
       WHERE pool_status <> 'retired'
         AND UPPER(key_code) = ANY($1::text[])`,
      [upperCodes],
    );
    return new Set(res.rows.map((r) => r.code_upper));
  }

  async createBatch(entries: KeyPoolBatchInsertEntry[]): Promise<KeyPoolItem[]> {
    if (entries.length === 0) return [];
    return withDbTransaction(async () => {
      const seenInBatch = new Set<string>();
      const canonicalList: string[] = [];
      for (const entry of entries) {
        const canon = canonicalKeyCode(entry.keyCode);
        if (seenInBatch.has(canon)) {
          throw new Error(`Mã License Key "${entry.keyCode}" đã tồn tại trong Kho.`);
        }
        seenInBatch.add(canon);
        canonicalList.push(canon);
      }

      const activeMatches = await this.findActiveCanonicalCodes(canonicalList);
      for (const entry of entries) {
        if (activeMatches.has(canonicalKeyCode(entry.keyCode))) {
          throw new Error(`Mã License Key "${entry.keyCode}" đã tồn tại trong Kho.`);
        }
      }

      const created: KeyPoolItem[] = [];
      for (const entry of entries) {
        const row = await dbQueryOne<KeyPoolDbRow>(
          `INSERT INTO cic_license.key_pool
            (product_id, key_code, version, license_type_label, pool_status, vendor_status,
             expired_at, imported_by, note)
           VALUES ($1,$2,$3,$4,'in_stock','initialized',$5::timestamptz,$6,$7)
           RETURNING *`,
          [
            entry.productId,
            entry.keyCode,
            entry.version,
            entry.licenseTypeLabel,
            entry.expiredAt,
            entry.importedBy,
            entry.note,
          ],
        );
        if (row) created.push(toKeyPoolItem(row));
      }
      return created;
    });
  }

  async updateNote(id: string, note: string | null): Promise<KeyPoolItem> {
    const row = await dbQueryOne<KeyPoolDbRow>(
      `UPDATE cic_license.key_pool
       SET note = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [note, id],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    return toKeyPoolItem(row);
  }

  async retire(id: string, note?: string | null): Promise<KeyPoolItem> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    if (existing.poolStatus === "allocated") {
      throw new Error("Không thể hủy Key đã xuất cấp cho khách hàng từ màn Kho.");
    }
    if (existing.poolStatus === "retired") {
      throw new Error("Key này đã ở trạng thái hủy khỏi kho.");
    }

    const row = await dbQueryOne<KeyPoolDbRow>(
      `UPDATE cic_license.key_pool
       SET pool_status = 'retired',
           note = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [note !== undefined ? note : existing.note, id],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    return toKeyPoolItem(row);
  }

  async bulkUpdateInStock(
    ids: string[],
    patch: KeyPoolBulkUpdatePatch,
  ): Promise<KeyPoolItem[]> {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) return [];

    return withDbTransaction(async () => {
      const locked = await dbQuery<{ id: string; key_code: string; pool_status: string }>(
        `SELECT id, key_code, pool_status
         FROM cic_license.key_pool
         WHERE id = ANY($1::uuid[])
         FOR UPDATE`,
        [uniqueIds],
      );
      if (locked.rows.length !== uniqueIds.length) {
        throw new Error("Một số bản ghi Key được chọn không còn tồn tại trong Kho.");
      }
      const nonInStock = locked.rows.find((r) => r.pool_status !== "in_stock");
      if (nonInStock) {
        throw new Error(
          `Key "${nonInStock.key_code}" không ở trạng thái Trong kho — chỉ được sửa hàng loạt các Key chưa xuất cấp.`,
        );
      }

      const sets: string[] = [];
      const params: unknown[] = [];

      if (patch.productId !== undefined) {
        params.push(patch.productId);
        sets.push(`product_id = $${params.length}`);
      }
      if (patch.version !== undefined) {
        params.push(patch.version);
        sets.push(`version = $${params.length}`);
      }
      if (patch.licenseTypeLabel !== undefined) {
        params.push(patch.licenseTypeLabel);
        sets.push(`license_type_label = $${params.length}`);
      }
      if (patch.expiredAt !== undefined) {
        params.push(patch.expiredAt);
        sets.push(`expired_at = $${params.length}::timestamptz`);
      }
      if (patch.note !== undefined) {
        params.push(patch.note);
        sets.push(`note = $${params.length}`);
      }

      sets.push("updated_at = NOW()");
      params.push(uniqueIds);

      const res = await dbQuery<KeyPoolDbRow>(
        `UPDATE cic_license.key_pool
         SET ${sets.join(", ")}
         WHERE id = ANY($${params.length}::uuid[])
           AND pool_status = 'in_stock'
         RETURNING *`,
        params,
      );
      return res.rows.map(toKeyPoolItem);
    });
  }

  async bulkRetireInStock(ids: string[], note?: string | null): Promise<KeyPoolItem[]> {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) return [];

    return withDbTransaction(async () => {
      const locked = await dbQuery<{ id: string; key_code: string; pool_status: string }>(
        `SELECT id, key_code, pool_status
         FROM cic_license.key_pool
         WHERE id = ANY($1::uuid[])
         FOR UPDATE`,
        [uniqueIds],
      );
      if (locked.rows.length !== uniqueIds.length) {
        throw new Error("Một số bản ghi Key được chọn không còn tồn tại trong Kho.");
      }
      const allocated = locked.rows.find((r) => r.pool_status === "allocated");
      if (allocated) {
        throw new Error(
          `Key "${allocated.key_code}" đã xuất cấp cho khách hàng — không thể hủy từ màn Kho.`,
        );
      }
      const retired = locked.rows.find((r) => r.pool_status === "retired");
      if (retired) {
        throw new Error(`Key "${retired.key_code}" đã ở trạng thái hủy khỏi kho.`);
      }

      const hasReason = note !== undefined && note !== null && note.length > 0;
      const res = hasReason
        ? await dbQuery<KeyPoolDbRow>(
            `UPDATE cic_license.key_pool
             SET pool_status = 'retired',
                 note = $1,
                 updated_at = NOW()
             WHERE id = ANY($2::uuid[])
               AND pool_status = 'in_stock'
             RETURNING *`,
            [note, uniqueIds],
          )
        : await dbQuery<KeyPoolDbRow>(
            `UPDATE cic_license.key_pool
             SET pool_status = 'retired',
                 updated_at = NOW()
             WHERE id = ANY($1::uuid[])
               AND pool_status = 'in_stock'
             RETURNING *`,
            [uniqueIds],
          );
      return res.rows.map(toKeyPoolItem);
    });
  }

  async withdrawFifo(
    request: KeyPoolFifoRequest,
    allocateToLicenseKeyId?: string | null,
  ): Promise<KeyPoolItem[]> {
    return withDbTransaction(async () => {
      const targetVersion = normalizeOptionalLabel(request.version);
      const targetLicenseType = normalizeOptionalLabel(request.licenseTypeLabel);

      const lockedRes = await dbQuery<KeyPoolDbRow>(KEY_POOL_FIFO_SELECT_SQL, [
        request.productId,
        targetVersion,
        targetLicenseType,
        request.quantity,
      ]);

      if (lockedRes.rows.length < request.quantity) {
        throw new Error(
          `Kho chỉ còn ${lockedRes.rows.length} Key phù hợp sẵn sàng (yêu cầu rút ${request.quantity}).`,
        );
      }

      const withdrawn: KeyPoolItem[] = [];
      for (const row of lockedRes.rows) {
        const updated = await dbQueryOne<KeyPoolDbRow>(
          `UPDATE cic_license.key_pool
           SET pool_status = 'allocated',
               allocated_license_key_id = $1,
               allocated_at = NOW(),
               updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [allocateToLicenseKeyId ?? null, row.id],
        );
        if (updated) withdrawn.push(toKeyPoolItem(updated));
      }
      return withdrawn;
    });
  }

  async markAllocated(id: string, licenseKeyId: string): Promise<KeyPoolItem> {
    const row = await dbQueryOne<KeyPoolDbRow>(
      `UPDATE cic_license.key_pool
       SET pool_status = 'allocated',
           allocated_license_key_id = $1,
           allocated_at = COALESCE(allocated_at, NOW()),
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [licenseKeyId, id],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản ghi Key trong kho để gắn liên kết cấp phát.");
    }
    return toKeyPoolItem(row);
  }

  async returnToPoolByLicenseKeyId(licenseKeyId: string): Promise<KeyPoolItem | null> {
    const row = await dbQueryOne<KeyPoolDbRow>(
      `UPDATE cic_license.key_pool
       SET pool_status = 'in_stock',
           allocated_license_key_id = NULL,
           allocated_at = NULL,
           updated_at = NOW()
       WHERE allocated_license_key_id = $1
         AND pool_status = 'allocated'
       RETURNING *`,
      [licenseKeyId],
    );
    return row ? toKeyPoolItem(row) : null;
  }

  async updateVendorCheckResult(
    id: string,
    patch: { vendorStatus: KeyPoolVendorStatus; expiredAt?: string | null },
  ): Promise<KeyPoolItem> {
    const row = await dbQueryOne<KeyPoolDbRow>(
      `UPDATE cic_license.key_pool
       SET vendor_status = $1,
           expired_at = COALESCE($2::timestamptz, expired_at),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [patch.vendorStatus, patch.expiredAt ?? null, id],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản ghi Key trong kho để cập nhật kiểm tra hãng.");
    }
    return toKeyPoolItem(row);
  }
}

import "server-only";
import { dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import { canonicalKeyCode } from "@/lib/erp-seam";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import type {
  CreateLicenseKeyEntry,
  InternalKeyCreateEntry,
  InternalKeyUpdatePatch,
  LicenseKey,
  LicenseVendorStatus,
  PortalAllocationPatch,
  SelfCheckinOverwritePayload,
  UpdateCustomerKeyInput,
} from "./schema";
import type { LicenseKeyFilter, LicenseKeyRepository } from "./repository";
import {
  hydrateLicenseKeys,
  toLicenseKey,
  type LicenseKeyDbRow,
} from "./db-mappers";
import {
  dbClearCheckinTokenHash,
  dbConsumeCheckinTokenAndUpdate,
  dbCreateInternalKeysBatch,
  dbDeleteInternalKey,
  dbFindActiveByCheckinTokenHash,
  dbSetCheckinTokenHash,
  dbUpdateInternalKey,
  dbUpdatePortalAllocation,
} from "./db-portal-ops";

export { toLicenseKey, type LicenseKeyDbRow };

export class DbLicenseKeyRepository implements LicenseKeyRepository {
  async findAll(filter?: LicenseKeyFilter): Promise<LicenseKey[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.isCicProvided !== undefined) {
      params.push(filter.isCicProvided);
      conditions.push(`is_cic_provided = $${params.length}`);
    }
    if (filter?.customerId && filter.customerId !== "all") {
      params.push(filter.customerId);
      conditions.push(`customer_id = $${params.length}`);
    }
    if (filter?.contractId && filter.contractId !== "all") {
      params.push(filter.contractId);
      conditions.push(`contract_id = $${params.length}`);
    }
    if (filter?.productId && filter.productId !== "all") {
      params.push(filter.productId);
      conditions.push(`product_id = $${params.length}`);
    }
    if (filter?.vendorStatus && filter.vendorStatus !== "all") {
      params.push(filter.vendorStatus);
      conditions.push(`vendor_status = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(key_code ILIKE ${p} OR COALESCE(pc_name, '') ILIKE ${p} OR COALESCE(mac_address, '') ILIKE ${p} OR COALESCE(end_user_name, '') ILIKE ${p} OR COALESCE(department, '') ILIKE ${p} OR COALESCE(admin_note, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<LicenseKeyDbRow>(
      `SELECT *
       FROM cic_license.license_keys
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return hydrateLicenseKeys(res.rows);
  }

  async findById(id: string): Promise<LicenseKey | null> {
    const row = await dbQueryOne<LicenseKeyDbRow>(
      "SELECT * FROM cic_license.license_keys WHERE id = $1",
      [id],
    );
    if (!row) return null;
    const [hydrated] = await hydrateLicenseKeys([row]);
    return hydrated ?? null;
  }

  async findActiveCicCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>> {
    if (canonicalCodes.length === 0) return new Set();
    const upperCodes = Array.from(new Set(canonicalCodes.map((c) => c.toUpperCase())));
    const res = await dbQuery<{ code_upper: string }>(
      `SELECT UPPER(key_code) AS code_upper
       FROM cic_license.license_keys
       WHERE is_cic_provided = TRUE
         AND vendor_status <> 'revoked'
         AND UPPER(key_code) = ANY($1::text[])`,
      [upperCodes],
    );
    return new Set(res.rows.map((r) => r.code_upper));
  }

  async createBatch(entries: CreateLicenseKeyEntry[]): Promise<LicenseKey[]> {
    if (entries.length === 0) return [];
    return withDbTransaction(async () => {
      const seenInBatch = new Set<string>();
      const cicCodes: string[] = [];
      for (const entry of entries) {
        if (!entry.isCicProvided) continue;
        const canon = canonicalKeyCode(entry.keyCode);
        if (seenInBatch.has(canon)) {
          throw new Error(
            `Mã License Key "${entry.keyCode}" đang được cấp cho khách hàng khác (chưa thu hồi).`,
          );
        }
        seenInBatch.add(canon);
        cicCodes.push(canon);
      }

      const activeMatches = await this.findActiveCicCanonicalCodes(cicCodes);
      for (const entry of entries) {
        if (entry.isCicProvided && activeMatches.has(canonicalKeyCode(entry.keyCode))) {
          throw new Error(
            `Mã License Key "${entry.keyCode}" đang được cấp cho khách hàng khác (chưa thu hồi).`,
          );
        }
      }

      const created: LicenseKey[] = [];
      for (const entry of entries) {
        const row = await dbQueryOne<LicenseKeyDbRow>(
          `INSERT INTO cic_license.license_keys
            (customer_id, contract_id, contract_item_id, is_cic_provided, product_id,
             key_code, delivery_method, license_type_label, version, warranty_info,
             vendor_status, issued_at, expired_at, sale_owner_email, admin_note,
             usage_status, updated_by_actor)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::timestamptz,$13::timestamptz,$14,$15,'unused',$16)
           RETURNING *`,
          [
            entry.customerId,
            entry.contractId,
            entry.contractItemId,
            entry.isCicProvided,
            entry.productId,
            entry.keyCode,
            entry.deliveryMethod,
            entry.licenseTypeLabel,
            entry.version,
            entry.warrantyInfo,
            entry.vendorStatus ?? "activated",
            entry.issuedAt,
            entry.expiredAt,
            entry.saleOwnerEmail,
            entry.adminNote,
            entry.updatedByActor,
          ],
        );
        if (row) created.push(toLicenseKey(row, []));
      }
      return created;
    });
  }

  async updateAdminFields(
    id: string,
    input: UpdateCustomerKeyInput,
    actorName: string,
  ): Promise<LicenseKey> {
    const existing = await this.findById(id);
    if (!existing) throw new Error("Không tìm thấy bản ghi License Key.");
    if (existing.vendorStatus === "revoked") {
      throw new Error("Key đã thu hồi không thể chỉnh sửa trạng thái trực tiếp.");
    }

    const row = await dbQueryOne<LicenseKeyDbRow>(
      `UPDATE cic_license.license_keys
       SET vendor_status = $1,
           issued_at = $2::timestamptz,
           expired_at = $3::timestamptz,
           warranty_info = $4,
           admin_note = $5,
           updated_by_actor = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        input.vendorStatus ?? existing.vendorStatus,
        input.issuedAt !== undefined ? input.issuedAt : existing.issuedAt,
        input.expiredAt !== undefined ? input.expiredAt : existing.expiredAt,
        input.warrantyInfo !== undefined ? input.warrantyInfo : existing.warrantyInfo,
        input.adminNote !== undefined ? input.adminNote : existing.adminNote,
        actorName,
        id,
      ],
    );
    if (!row) throw new Error("Không tìm thấy bản ghi License Key.");
    return toLicenseKey(row, existing.linkedIssuedDocs);
  }

  async revoke(id: string, reason: string, actorName: string): Promise<LicenseKey> {
    const existing = await this.findById(id);
    if (!existing) throw new Error("Không tìm thấy bản ghi License Key.");
    if (existing.vendorStatus === "revoked") {
      throw new Error("Bản ghi License Key này đã được thu hồi trước đó.");
    }

    const today = new Date().toISOString().slice(0, 10);
    const reasonEntry = `[Thu hồi ${today} - ${actorName}]: ${reason.trim()}`;
    const combinedNote = (
      existing.adminNote ? `${existing.adminNote}\n${reasonEntry}` : reasonEntry
    ).slice(0, 1000);

    const row = await dbQueryOne<LicenseKeyDbRow>(
      `UPDATE cic_license.license_keys
       SET vendor_status = 'revoked',
           admin_note = $1,
           checkin_token_hash = NULL,
           checkin_expires_at = NULL,
           updated_by_actor = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [combinedNote, actorName, id],
    );
    if (!row) throw new Error("Không tìm thấy bản ghi License Key.");
    return toLicenseKey(row, existing.linkedIssuedDocs);
  }

  async updatePortalAllocation(
    id: string,
    customerId: string,
    patch: PortalAllocationPatch,
    actorName: string,
  ): Promise<LicenseKey> {
    const existing = await this.findById(id);
    return dbUpdatePortalAllocation(existing, id, customerId, patch, actorName);
  }

  async updatePortalAllocationBatch(
    customerId: string,
    updates: Array<{ id: string; patch: PortalAllocationPatch }>,
    actorName: string,
  ): Promise<LicenseKey[]> {
    return withDbTransaction(async () => {
      const results: LicenseKey[] = [];
      for (const item of updates) {
        results.push(
          await this.updatePortalAllocation(item.id, customerId, item.patch, actorName),
        );
      }
      return results;
    });
  }

  async setCheckinTokenHash(
    id: string,
    customerId: string,
    tokenHash: string,
    expiresAtIso: string,
    actorName: string,
  ): Promise<{ key: LicenseKey; replacedExisting: boolean }> {
    const existing = await this.findById(id);
    return dbSetCheckinTokenHash(existing, id, customerId, tokenHash, expiresAtIso, actorName);
  }

  async clearCheckinTokenHash(
    id: string,
    customerId: string,
    actorName: string,
  ): Promise<LicenseKey> {
    return dbClearCheckinTokenHash(id, customerId, actorName);
  }

  async findActiveByCheckinTokenHash(
    tokenHash: string,
    nowIso: string,
  ): Promise<LicenseKey | null> {
    return dbFindActiveByCheckinTokenHash(tokenHash, nowIso);
  }

  async consumeCheckinTokenAndUpdate(
    tokenHash: string,
    nowIso: string,
    payload: SelfCheckinOverwritePayload,
  ): Promise<LicenseKey | null> {
    return dbConsumeCheckinTokenAndUpdate(tokenHash, nowIso, payload);
  }

  async countInternalKeysByCustomer(customerId: string): Promise<number> {
    const row = await dbQueryOne<{ cnt: string }>(
      `SELECT COUNT(*)::TEXT AS cnt
       FROM cic_license.license_keys
       WHERE customer_id = $1 AND is_cic_provided = FALSE`,
      [customerId],
    );
    return Number.parseInt(row?.cnt ?? "0", 10) || 0;
  }

  async createInternalKeysBatch(
    customerId: string,
    entries: InternalKeyCreateEntry[],
    actorName: string,
  ): Promise<LicenseKey[]> {
    return dbCreateInternalKeysBatch(customerId, entries, actorName);
  }

  async updateInternalKey(
    id: string,
    customerId: string,
    patch: InternalKeyUpdatePatch,
    actorName: string,
  ): Promise<LicenseKey> {
    const existing = await this.findById(id);
    return dbUpdateInternalKey(existing, id, customerId, patch, actorName);
  }

  async deleteInternalKey(id: string, customerId: string): Promise<void> {
    return dbDeleteInternalKey(id, customerId);
  }

  async applyAdminSupportKeySync(
    id: string,
    customerId: string,
    action: "set_maintenance" | "clear_to_unused",
    actorName: string,
  ): Promise<LicenseKey> {
    const sql =
      action === "set_maintenance"
        ? `UPDATE cic_license.license_keys
           SET usage_status = 'maintenance', updated_by_actor = $1, updated_at = NOW()
           WHERE id = $2 AND customer_id = $3 AND is_cic_provided = TRUE
           RETURNING *`
        : `UPDATE cic_license.license_keys
           SET usage_status = 'unused',
               pc_name = NULL,
               mac_address = NULL,
               end_user_name = NULL,
               end_user_email = NULL,
               end_user_phone = NULL,
               department = NULL,
               updated_by_actor = $1,
               updated_at = NOW()
           WHERE id = $2 AND customer_id = $3 AND is_cic_provided = TRUE
           RETURNING *`;
    const row = await dbQueryOne<LicenseKeyDbRow>(sql, [actorName, id, customerId]);
    if (!row) {
      throw new Error("Không tìm thấy bản quyền CIC liên kết với yêu cầu hỗ trợ.");
    }
    const [hydrated] = await hydrateLicenseKeys([row]);
    return hydrated ?? toLicenseKey(row, []);
  }

  async applyVendorSyncUpdate(
    id: string,
    patch: {
      vendorStatus?: LicenseVendorStatus;
      activatedAt?: string | null;
      expiredAt?: string | null;
      lastCheckedAt: string;
    },
  ): Promise<LicenseKey> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy bản quyền để cập nhật đồng bộ hãng.");
    }
    // BR-5.2.1 No-Null-Overwrite on expiredAt & activatedAt
    const nextExpiredAt =
      patch.expiredAt !== undefined && patch.expiredAt !== null
        ? patch.expiredAt
        : existing.expiredAt;
    const nextActivatedAt =
      patch.activatedAt !== undefined && patch.activatedAt !== null
        ? patch.activatedAt
        : existing.activatedAt;
    const effectiveStatus = computeEffectiveVendorStatus(
      patch.vendorStatus ?? existing.vendorStatus,
      nextExpiredAt,
    );

    const row = await dbQueryOne<LicenseKeyDbRow>(
      `UPDATE cic_license.license_keys
       SET vendor_status = $1,
           activated_at = $2::timestamptz,
           expired_at = $3::timestamptz,
           last_checked_at = $4::timestamptz,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [effectiveStatus, nextActivatedAt, nextExpiredAt, patch.lastCheckedAt, id],
    );
    if (!row) {
      throw new Error("Không tìm thấy bản quyền để cập nhật đồng bộ hãng.");
    }
    return toLicenseKey(row, existing.linkedIssuedDocs);
  }
}

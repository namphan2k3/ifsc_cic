import "server-only";
import { dbExec, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import type {
  InternalKeyCreateEntry,
  InternalKeyUpdatePatch,
  LicenseKey,
  PortalAllocationPatch,
  SelfCheckinOverwritePayload,
} from "./schema";
import {
  hydrateLicenseKeys,
  toLicenseKey,
  type LicenseKeyDbRow,
} from "./db-mappers";

export async function dbUpdatePortalAllocation(
  existing: LicenseKey | null,
  id: string,
  customerId: string,
  patch: PortalAllocationPatch,
  actorName: string,
): Promise<LicenseKey> {
  if (
    !existing ||
    existing.customerId !== customerId ||
    !existing.isCicProvided ||
    existing.vendorStatus === "revoked"
  ) {
    throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
  }

  const row = await dbQueryOne<LicenseKeyDbRow>(
    `UPDATE cic_license.license_keys
     SET usage_status = $1,
         pc_name = $2,
         mac_address = $3,
         end_user_name = $4,
         end_user_email = $5,
         end_user_phone = $6,
         department = $7,
         customer_note = $8,
         updated_by_actor = $9,
         updated_at = NOW()
     WHERE id = $10 AND customer_id = $11 AND is_cic_provided = TRUE AND vendor_status <> 'revoked'
     RETURNING *`,
    [
      patch.usageStatus ?? existing.usageStatus,
      patch.pcName !== undefined ? patch.pcName : existing.pcName,
      patch.macAddress !== undefined ? patch.macAddress : existing.macAddress,
      patch.endUserName !== undefined ? patch.endUserName : existing.endUserName,
      patch.endUserEmail !== undefined ? patch.endUserEmail : existing.endUserEmail,
      patch.endUserPhone !== undefined ? patch.endUserPhone : existing.endUserPhone,
      patch.department !== undefined ? patch.department : existing.department,
      patch.customerNote !== undefined ? patch.customerNote : existing.customerNote,
      actorName,
      id,
      customerId,
    ],
  );
  if (!row) {
    throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
  }
  return toLicenseKey(row, existing.linkedIssuedDocs);
}

export async function dbSetCheckinTokenHash(
  existing: LicenseKey | null,
  id: string,
  customerId: string,
  tokenHash: string,
  expiresAtIso: string,
  actorName: string,
): Promise<{ key: LicenseKey; replacedExisting: boolean }> {
  if (
    !existing ||
    existing.customerId !== customerId ||
    !existing.isCicProvided ||
    existing.vendorStatus === "revoked"
  ) {
    throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
  }

  const replacedExisting = Boolean(
    existing.checkinTokenHash &&
      existing.checkinExpiresAt &&
      new Date(existing.checkinExpiresAt).getTime() > Date.now(),
  );

  const row = await dbQueryOne<LicenseKeyDbRow>(
    `UPDATE cic_license.license_keys
     SET checkin_token_hash = $1,
         checkin_expires_at = $2::timestamptz,
         updated_by_actor = $3,
         updated_at = NOW()
     WHERE id = $4 AND customer_id = $5 AND is_cic_provided = TRUE AND vendor_status <> 'revoked'
     RETURNING *`,
    [tokenHash, expiresAtIso, actorName, id, customerId],
  );
  if (!row) {
    throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
  }
  return { key: toLicenseKey(row, existing.linkedIssuedDocs), replacedExisting };
}

export async function dbClearCheckinTokenHash(
  id: string,
  customerId: string,
  actorName: string,
): Promise<LicenseKey> {
  const row = await dbQueryOne<LicenseKeyDbRow>(
    `UPDATE cic_license.license_keys
     SET checkin_token_hash = NULL,
         checkin_expires_at = NULL,
         updated_by_actor = $1,
         updated_at = NOW()
     WHERE id = $2 AND customer_id = $3 AND is_cic_provided = TRUE
     RETURNING *`,
    [actorName, id, customerId],
  );
  if (!row) {
    throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
  }
  const [hydrated] = await hydrateLicenseKeys([row]);
  return hydrated ?? toLicenseKey(row, []);
}

export async function dbFindActiveByCheckinTokenHash(
  tokenHash: string,
  nowIso: string,
): Promise<LicenseKey | null> {
  const row = await dbQueryOne<LicenseKeyDbRow>(
    `SELECT *
     FROM cic_license.license_keys
     WHERE checkin_token_hash = $1
       AND checkin_expires_at > $2::timestamptz
       AND is_cic_provided = TRUE
       AND vendor_status <> 'revoked'
     LIMIT 1`,
    [tokenHash, nowIso],
  );
  return row ? toLicenseKey(row, []) : null;
}

export async function dbConsumeCheckinTokenAndUpdate(
  tokenHash: string,
  nowIso: string,
  payload: SelfCheckinOverwritePayload,
): Promise<LicenseKey | null> {
  // Atomic One-Time Burn (`BR-4.3.3`): full overwrite of all 8 allocation fields, customer_note = NULL, burn token
  const row = await dbQueryOne<LicenseKeyDbRow>(
    `UPDATE cic_license.license_keys
     SET usage_status = 'in_use',
         pc_name = $1,
         mac_address = $2,
         end_user_name = $3,
         end_user_email = $4,
         end_user_phone = $5,
         department = $6,
         customer_note = NULL,
         checkin_token_hash = NULL,
         checkin_expires_at = NULL,
         checkin_completed_at = $7::timestamptz,
         updated_by_actor = 'self_checkin',
         updated_at = $7::timestamptz
     WHERE checkin_token_hash = $8
       AND checkin_expires_at > $7::timestamptz
       AND is_cic_provided = TRUE
       AND vendor_status <> 'revoked'
     RETURNING *`,
    [
      payload.pcName,
      payload.macAddress,
      payload.endUserName,
      payload.endUserEmail,
      payload.endUserPhone,
      payload.department,
      nowIso,
      tokenHash,
    ],
  );
  return row ? toLicenseKey(row, []) : null;
}

export async function dbCreateInternalKeysBatch(
  customerId: string,
  entries: InternalKeyCreateEntry[],
  actorName: string,
): Promise<LicenseKey[]> {
  if (entries.length === 0) return [];
  return withDbTransaction(async () => {
    const created: LicenseKey[] = [];
    for (const entry of entries) {
      const vendorStatus = computeEffectiveVendorStatus("activated", entry.expiredAt);
      const row = await dbQueryOne<LicenseKeyDbRow>(
        `INSERT INTO cic_license.license_keys
          (customer_id, is_cic_provided, custom_product_name, custom_vendor_name,
           custom_vendor_contact, key_code, license_type_label, version, vendor_status,
           issued_at, expired_at, usage_status, pc_name, mac_address, end_user_name,
           end_user_email, end_user_phone, department, customer_note, updated_by_actor)
         VALUES ($1,FALSE,$2,$3,$4,$5,$6,$7,$8,$9::timestamptz,$10::timestamptz,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         RETURNING *`,
        [
          customerId,
          entry.customProductName,
          entry.customVendorName,
          entry.customVendorContact,
          entry.keyCode,
          entry.licenseTypeLabel,
          entry.version,
          vendorStatus,
          entry.issuedAt,
          entry.expiredAt,
          entry.usageStatus,
          entry.pcName,
          entry.macAddress,
          entry.endUserName,
          entry.endUserEmail,
          entry.endUserPhone,
          entry.department,
          entry.customerNote,
          actorName,
        ],
      );
      if (row) created.push(toLicenseKey(row, []));
    }
    return created;
  });
}

export async function dbUpdateInternalKey(
  existing: LicenseKey | null,
  id: string,
  customerId: string,
  patch: InternalKeyUpdatePatch,
  actorName: string,
): Promise<LicenseKey> {
  if (!existing || existing.customerId !== customerId || existing.isCicProvided) {
    throw new Error("Không tìm thấy phần mềm tự quản lý hợp lệ thuộc đơn vị của bạn.");
  }
  const nextExpiredAt = patch.expiredAt !== undefined ? patch.expiredAt : existing.expiredAt;
  const vendorStatus = computeEffectiveVendorStatus("activated", nextExpiredAt);

  const row = await dbQueryOne<LicenseKeyDbRow>(
    `UPDATE cic_license.license_keys
     SET custom_product_name = $1,
         custom_vendor_name = $2,
         custom_vendor_contact = $3,
         key_code = $4,
         version = $5,
         license_type_label = $6,
         issued_at = $7::timestamptz,
         expired_at = $8::timestamptz,
         vendor_status = $9,
         usage_status = $10,
         pc_name = $11,
         mac_address = $12,
         end_user_name = $13,
         end_user_email = $14,
         end_user_phone = $15,
         department = $16,
         customer_note = $17,
         updated_by_actor = $18,
         updated_at = NOW()
     WHERE id = $19 AND customer_id = $20 AND is_cic_provided = FALSE
     RETURNING *`,
    [
      patch.customProductName !== undefined
        ? patch.customProductName
        : existing.customProductName,
      patch.customVendorName !== undefined
        ? patch.customVendorName
        : existing.customVendorName,
      patch.customVendorContact !== undefined
        ? patch.customVendorContact
        : existing.customVendorContact,
      patch.keyCode !== undefined ? patch.keyCode : existing.keyCode,
      patch.version !== undefined ? patch.version : existing.version,
      patch.licenseTypeLabel !== undefined
        ? patch.licenseTypeLabel
        : existing.licenseTypeLabel,
      patch.issuedAt !== undefined ? patch.issuedAt : existing.issuedAt,
      nextExpiredAt,
      vendorStatus,
      patch.usageStatus ?? existing.usageStatus,
      patch.pcName !== undefined ? patch.pcName : existing.pcName,
      patch.macAddress !== undefined ? patch.macAddress : existing.macAddress,
      patch.endUserName !== undefined ? patch.endUserName : existing.endUserName,
      patch.endUserEmail !== undefined ? patch.endUserEmail : existing.endUserEmail,
      patch.endUserPhone !== undefined ? patch.endUserPhone : existing.endUserPhone,
      patch.department !== undefined ? patch.department : existing.department,
      patch.customerNote !== undefined ? patch.customerNote : existing.customerNote,
      actorName,
      id,
      customerId,
    ],
  );
  if (!row) {
    throw new Error("Không tìm thấy phần mềm tự quản lý hợp lệ thuộc đơn vị của bạn.");
  }
  return toLicenseKey(row, []);
}

export async function dbDeleteInternalKey(id: string, customerId: string): Promise<void> {
  const affected = await dbExec(
    `DELETE FROM cic_license.license_keys
     WHERE id = $1 AND customer_id = $2 AND is_cic_provided = FALSE`,
    [id, customerId],
  );
  if (affected === 0) {
    throw new Error("Không tìm thấy phần mềm tự quản lý hợp lệ thuộc đơn vị của bạn.");
  }
}

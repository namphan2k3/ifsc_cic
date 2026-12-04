import "server-only";
import { dbQuery } from "@/lib/db/pool";
import { LicenseKeySchema, type LicenseKey } from "./schema";

export interface LicenseKeyDbRow {
  id: string;
  customer_id: string;
  contract_id: string | null;
  contract_item_id: string | null;
  is_cic_provided: boolean;
  product_id: string | null;
  custom_product_name: string | null;
  custom_vendor_name: string | null;
  custom_vendor_contact: string | null;
  key_code: string;
  delivery_method: string | null;
  license_type_label: string | null;
  version: string | null;
  warranty_info: string | null;
  vendor_status: string;
  issued_at: Date | string | null;
  activated_at: Date | string | null;
  expired_at: Date | string | null;
  last_checked_at: Date | string | null;
  sale_owner_email: string | null;
  admin_note: string | null;
  usage_status: string;
  pc_name: string | null;
  mac_address: string | null;
  end_user_name: string | null;
  end_user_email: string | null;
  end_user_phone: string | null;
  department: string | null;
  customer_note: string | null;
  updated_by_actor: string | null;
  checkin_token_hash: string | null;
  checkin_expires_at: Date | string | null;
  checkin_completed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function toIsoOrNull(value: Date | string | null): string | null {
  if (value === null) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export function toLicenseKey(
  row: LicenseKeyDbRow,
  linkedIssuedDocs: string[] = [],
): LicenseKey {
  return LicenseKeySchema.parse({
    id: row.id,
    customerId: row.customer_id,
    contractId: row.contract_id,
    contractItemId: row.contract_item_id,
    isCicProvided: row.is_cic_provided,
    productId: row.product_id,
    customProductName: row.custom_product_name,
    customVendorName: row.custom_vendor_name,
    customVendorContact: row.custom_vendor_contact,
    keyCode: row.key_code,
    deliveryMethod: row.delivery_method,
    licenseTypeLabel: row.license_type_label,
    version: row.version,
    warrantyInfo: row.warranty_info,
    vendorStatus: row.vendor_status,
    issuedAt: toIsoOrNull(row.issued_at),
    activatedAt: toIsoOrNull(row.activated_at),
    expiredAt: toIsoOrNull(row.expired_at),
    lastCheckedAt: toIsoOrNull(row.last_checked_at),
    saleOwnerEmail: row.sale_owner_email,
    adminNote: row.admin_note,
    usageStatus: row.usage_status,
    pcName: row.pc_name,
    macAddress: row.mac_address,
    endUserName: row.end_user_name,
    endUserEmail: row.end_user_email,
    endUserPhone: row.end_user_phone,
    department: row.department,
    customerNote: row.customer_note,
    updatedByActor: row.updated_by_actor,
    checkinTokenHash: row.checkin_token_hash,
    checkinExpiresAt: toIsoOrNull(row.checkin_expires_at),
    checkinCompletedAt: toIsoOrNull(row.checkin_completed_at),
    linkedIssuedDocs,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export async function hydrateLicenseKeys(rows: LicenseKeyDbRow[]): Promise<LicenseKey[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const docsRes = await dbQuery<{ key_id: string; doc_number: string }>(
    `SELECT UNNEST(license_key_ids) AS key_id, doc_number
     FROM cic_license.handover_documents
     WHERE doc_status = 'issued'
       AND license_key_ids && $1::uuid[]
     ORDER BY created_at DESC`,
    [ids],
  );

  const docsByKey = new Map<string, string[]>();
  for (const row of docsRes.rows) {
    const list = docsByKey.get(row.key_id) ?? [];
    if (!list.includes(row.doc_number)) list.push(row.doc_number);
    docsByKey.set(row.key_id, list);
  }

  return rows.map((row) => toLicenseKey(row, docsByKey.get(row.id) ?? []));
}

import "server-only";
import { dbExec, dbQuery, dbQueryOne, withDbTransaction } from "@/lib/db/pool";
import { normalizeContractCode } from "@/lib/erp-seam";
import {
  ContractItemSchema,
  ContractSchema,
  type Contract,
  type ContractItem,
  type ParsedCreateContractInput,
  type UpdateContractInput,
} from "./schema";
import type { ContractFilter, ContractRepository } from "./repository";

export interface ContractDbRow {
  id: string;
  contract_code: string;
  customer_id: string;
  buyer_customer_id: string | null;
  signed_date: Date | string | null;
  contract_status: string;
  lead_unit: string | null;
  sale_owner_name: string | null;
  sale_owner_email: string | null;
  data_origin: string;
  erp_contract_id: string | null;
  erp_synced_at: Date | string | null;
  erp_raw_snapshot: Record<string, unknown> | null;
  note: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface ContractItemDbRow {
  id: string;
  contract_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  vendor_supplier: string | null;
  delivery_method: string | null;
  version: string | null;
  license_duration_label: string | null;
  warranty_info: string | null;
  quantity: number;
  issued_count: number;
  created_at: Date | string;
}

export function toContractItem(row: ContractItemDbRow): ContractItem {
  return ContractItemSchema.parse({
    id: row.id,
    contractId: row.contract_id,
    productId: row.product_id,
    productNameSnapshot: row.product_name_snapshot,
    vendorSupplier: row.vendor_supplier,
    deliveryMethod: row.delivery_method,
    version: row.version,
    licenseDurationLabel: row.license_duration_label,
    warrantyInfo: row.warranty_info,
    quantity: row.quantity,
    issuedCount: row.issued_count ?? 0,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  });
}

export function toContract(
  row: ContractDbRow,
  itemRows: ContractItemDbRow[] = [],
  docsCount = 0,
): Contract {
  return ContractSchema.parse({
    id: row.id,
    contractCode: row.contract_code,
    customerId: row.customer_id,
    buyerCustomerId: row.buyer_customer_id,
    signedDate:
      row.signed_date instanceof Date
        ? row.signed_date.toISOString().slice(0, 10)
        : row.signed_date
          ? row.signed_date.slice(0, 10)
          : null,
    contractStatus: row.contract_status,
    leadUnit: row.lead_unit,
    saleOwnerName: row.sale_owner_name,
    saleOwnerEmail: row.sale_owner_email,
    dataOrigin: row.data_origin,
    erpContractId: row.erp_contract_id,
    erpSyncedAt:
      row.erp_synced_at instanceof Date ? row.erp_synced_at.toISOString() : row.erp_synced_at,
    erpRawSnapshot: row.erp_raw_snapshot,
    note: row.note,
    docsCount,
    items: itemRows.map(toContractItem),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

async function hydrateContracts(rows: ContractDbRow[]): Promise<Contract[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [itemsRes, docsRes] = await Promise.all([
    dbQuery<ContractItemDbRow>(
      `SELECT *
       FROM cic_license.contract_items
       WHERE contract_id = ANY($1::uuid[])
       ORDER BY created_at ASC, id ASC`,
      [ids],
    ),
    dbQuery<{ contract_id: string; cnt: string }>(
      `SELECT contract_id, COUNT(*)::TEXT AS cnt
       FROM cic_license.handover_documents
       WHERE contract_id = ANY($1::uuid[]) AND doc_status = 'issued'
       GROUP BY contract_id`,
      [ids],
    ),
  ]);

  const itemMap = new Map<string, ContractItemDbRow[]>();
  for (const it of itemsRes.rows) {
    const list = itemMap.get(it.contract_id) ?? [];
    list.push(it);
    itemMap.set(it.contract_id, list);
  }

  const docCountMap = new Map<string, number>();
  for (const row of docsRes.rows) {
    docCountMap.set(row.contract_id, Number.parseInt(row.cnt, 10) || 0);
  }

  return rows.map((row) =>
    toContract(row, itemMap.get(row.id) ?? [], docCountMap.get(row.id) ?? 0),
  );
}

export class DbContractRepository implements ContractRepository {
  async findAll(filter?: ContractFilter): Promise<Contract[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.status && filter.status !== "all") {
      params.push(filter.status);
      conditions.push(`c.contract_status = $${params.length}`);
    }
    if (filter?.year && filter.year !== "all" && /^\d{4}$/.test(filter.year.trim())) {
      params.push(Number.parseInt(filter.year.trim(), 10));
      conditions.push(`EXTRACT(YEAR FROM c.signed_date) = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(c.contract_code ILIKE ${p} OR COALESCE(c.sale_owner_name, '') ILIKE ${p} OR COALESCE(c.sale_owner_email, '') ILIKE ${p} OR EXISTS (SELECT 1 FROM cic_license.contract_items ci WHERE ci.contract_id = c.id AND ci.product_name_snapshot ILIKE ${p}))`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<ContractDbRow>(
      `SELECT c.*
       FROM cic_license.contracts c
       ${whereClause}
       ORDER BY c.created_at DESC`,
      params,
    );
    return hydrateContracts(res.rows);
  }

  async findById(id: string): Promise<Contract | null> {
    const row = await dbQueryOne<ContractDbRow>(
      "SELECT * FROM cic_license.contracts WHERE id = $1",
      [id],
    );
    if (!row) return null;
    const [hydrated] = await hydrateContracts([row]);
    return hydrated ?? null;
  }

  async findByCode(contractCode: string): Promise<Contract | null> {
    const norm = normalizeContractCode(contractCode);
    const row = await dbQueryOne<ContractDbRow>(
      "SELECT * FROM cic_license.contracts WHERE UPPER(contract_code) = UPPER($1) LIMIT 1",
      [norm],
    );
    if (!row) return null;
    const [hydrated] = await hydrateContracts([row]);
    return hydrated ?? null;
  }

  async create(input: ParsedCreateContractInput): Promise<Contract> {
    return withDbTransaction(async () => {
      const contractRow = await dbQueryOne<ContractDbRow>(
        `INSERT INTO cic_license.contracts
          (contract_code, customer_id, buyer_customer_id, signed_date, contract_status,
           lead_unit, sale_owner_name, sale_owner_email, data_origin, note)
         VALUES ($1,$2,NULL,$3::date,$4,$5,$6,$7,'manual',$8)
         RETURNING *`,
        [
          normalizeContractCode(input.contractCode),
          input.customerId,
          input.signedDate ?? null,
          input.contractStatus,
          input.leadUnit ?? null,
          input.saleOwnerName ?? null,
          input.saleOwnerEmail ?? null,
          input.note ?? null,
        ],
      );
      if (!contractRow) {
        throw new Error("Không thể tạo hợp đồng mới.");
      }

      const itemRows: ContractItemDbRow[] = [];
      for (const item of input.items) {
        const inserted = await dbQueryOne<ContractItemDbRow>(
          `INSERT INTO cic_license.contract_items
            (contract_id, product_id, product_name_snapshot, vendor_supplier, delivery_method,
             version, license_duration_label, warranty_info, quantity, issued_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)
           RETURNING *`,
          [
            contractRow.id,
            item.productId ?? null,
            item.productNameSnapshot,
            item.vendorSupplier ?? null,
            item.deliveryMethod ?? null,
            item.version ?? null,
            item.licenseDurationLabel ?? null,
            item.warrantyInfo ?? null,
            item.quantity,
          ],
        );
        if (inserted) itemRows.push(inserted);
      }

      return toContract(contractRow, itemRows, 0);
    });
  }

  async update(id: string, input: UpdateContractInput): Promise<Contract> {
    return withDbTransaction(async () => {
      const current = await this.findById(id);
      if (!current) {
        throw new Error("Không tìm thấy hợp đồng cần cập nhật.");
      }

      const updatedContract = await dbQueryOne<ContractDbRow>(
        `UPDATE cic_license.contracts
         SET contract_code = $1,
             customer_id = $2,
             signed_date = $3::date,
             contract_status = $4,
             lead_unit = $5,
             sale_owner_name = $6,
             sale_owner_email = $7,
             note = $8,
             updated_at = NOW()
         WHERE id = $9
         RETURNING *`,
        [
          input.contractCode
            ? normalizeContractCode(input.contractCode)
            : current.contractCode,
          input.customerId ?? current.customerId,
          input.signedDate !== undefined ? input.signedDate : current.signedDate,
          input.contractStatus ?? current.contractStatus,
          input.leadUnit !== undefined ? input.leadUnit : current.leadUnit,
          input.saleOwnerName !== undefined ? input.saleOwnerName : current.saleOwnerName,
          input.saleOwnerEmail !== undefined ? input.saleOwnerEmail : current.saleOwnerEmail,
          input.note !== undefined ? input.note : current.note,
          id,
        ],
      );
      if (!updatedContract) {
        throw new Error("Không tìm thấy hợp đồng cần cập nhật.");
      }

      if (input.items) {
        const existingMap = new Map(current.items.map((it) => [it.id, it]));
        const keptIds: string[] = [];

        for (const row of input.items) {
          const prev = row.id ? existingMap.get(row.id) : undefined;
          if (prev) {
            keptIds.push(prev.id);
            await dbExec(
              `UPDATE cic_license.contract_items
               SET product_id = $1,
                   product_name_snapshot = $2,
                   vendor_supplier = $3,
                   delivery_method = $4,
                   version = $5,
                   license_duration_label = $6,
                   warranty_info = $7,
                   quantity = $8
               WHERE id = $9 AND contract_id = $10`,
              [
                row.productId !== undefined ? row.productId : prev.productId,
                row.productNameSnapshot,
                row.vendorSupplier !== undefined ? row.vendorSupplier : prev.vendorSupplier,
                row.deliveryMethod !== undefined ? row.deliveryMethod : prev.deliveryMethod,
                row.version !== undefined ? row.version : prev.version,
                row.licenseDurationLabel !== undefined
                  ? row.licenseDurationLabel
                  : prev.licenseDurationLabel,
                row.warrantyInfo !== undefined ? row.warrantyInfo : prev.warrantyInfo,
                row.quantity,
                prev.id,
                id,
              ],
            );
          } else {
            const inserted = await dbQueryOne<{ id: string }>(
              `INSERT INTO cic_license.contract_items
                (contract_id, product_id, product_name_snapshot, vendor_supplier, delivery_method,
                 version, license_duration_label, warranty_info, quantity, issued_count)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)
               RETURNING id`,
              [
                id,
                row.productId ?? null,
                row.productNameSnapshot,
                row.vendorSupplier ?? null,
                row.deliveryMethod ?? null,
                row.version ?? null,
                row.licenseDurationLabel ?? null,
                row.warrantyInfo ?? null,
                row.quantity,
              ],
            );
            if (inserted) keptIds.push(inserted.id);
          }
        }

        if (keptIds.length > 0) {
          await dbExec(
            `DELETE FROM cic_license.contract_items
             WHERE contract_id = $1 AND NOT (id = ANY($2::uuid[]))`,
            [id, keptIds],
          );
        }
      }

      const [hydrated] = await hydrateContracts([updatedContract]);
      if (!hydrated) {
        throw new Error("Không thể tải lại hợp đồng sau khi cập nhật.");
      }
      return hydrated;
    });
  }

  async adjustItemIssuedCount(
    contractId: string,
    contractItemId: string,
    delta: number,
  ): Promise<void> {
    await dbExec(
      `UPDATE cic_license.contract_items
       SET issued_count = GREATEST(0, issued_count + $1)
       WHERE id = $2 AND contract_id = $3`,
      [delta, contractItemId, contractId],
    );
    await dbExec(
      "UPDATE cic_license.contracts SET updated_at = NOW() WHERE id = $1",
      [contractId],
    );
  }
}

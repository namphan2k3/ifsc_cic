import "server-only";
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
  issued_count?: number;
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
        : row.signed_date,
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
    items: itemRows.map(toContractItem),
    docsCount,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbContractRepository implements ContractRepository {
  async findAll(_filter?: ContractFilter): Promise<Contract[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<Contract | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByCode(_contractCode: string): Promise<Contract | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_input: ParsedCreateContractInput): Promise<Contract> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(_id: string, _input: UpdateContractInput): Promise<Contract> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async adjustItemIssuedCount(
    _contractId: string,
    _contractItemId: string,
    _delta: number,
  ): Promise<void> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

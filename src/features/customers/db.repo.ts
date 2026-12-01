import "server-only";
import {
  CustomerSchema,
  type ParsedCreateCustomerInput,
  type Customer,
  type UpdateCustomerInput,
} from "./schema";
import type { CustomerFilter, CustomerRepository } from "./repository";

export interface CustomerDbRow {
  id: string;
  tax_code: string;
  entity_type: string;
  company_name: string;
  short_name: string | null;
  company_role: string;
  province: string | null;
  address: string | null;
  representative_name: string | null;
  representative_title: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  lead_unit: string | null;
  sale_owner_name: string | null;
  sale_owner_email: string | null;
  data_origin: string;
  erp_company_id: string | null;
  erp_synced_at: Date | string | null;
  note: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export function toCustomer(row: CustomerDbRow): Customer {
  return CustomerSchema.parse({
    id: row.id,
    taxCode: row.tax_code,
    entityType: row.entity_type,
    companyName: row.company_name,
    shortName: row.short_name,
    companyRole: row.company_role,
    province: row.province,
    address: row.address,
    representativeName: row.representative_name,
    representativeTitle: row.representative_title,
    phone: row.phone,
    email: row.email,
    website: row.website,
    leadUnit: row.lead_unit,
    saleOwnerName: row.sale_owner_name,
    saleOwnerEmail: row.sale_owner_email,
    dataOrigin: row.data_origin,
    erpCompanyId: row.erp_company_id,
    erpSyncedAt:
      row.erp_synced_at instanceof Date ? row.erp_synced_at.toISOString() : row.erp_synced_at,
    note: row.note,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbCustomerRepository implements CustomerRepository {
  async findAll(_filter?: CustomerFilter): Promise<Customer[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<Customer | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByTaxCode(_taxCode: string): Promise<Customer | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_input: ParsedCreateCustomerInput): Promise<Customer> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(_id: string, _input: UpdateCustomerInput): Promise<Customer> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

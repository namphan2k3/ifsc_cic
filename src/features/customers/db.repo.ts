import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import { normalizeTaxCode } from "@/lib/erp-seam";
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
  async findAll(filter?: CustomerFilter): Promise<Customer[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.entityType && filter.entityType !== "all") {
      params.push(filter.entityType);
      conditions.push(`entity_type = $${params.length}`);
    }
    if (filter?.companyRole && filter.companyRole !== "all") {
      params.push(filter.companyRole);
      conditions.push(`company_role = $${params.length}`);
    }
    if (filter?.province && filter.province.trim().length > 0) {
      params.push(filter.province.trim().toLowerCase());
      conditions.push(`LOWER(COALESCE(province, '')) = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(tax_code ILIKE ${p} OR company_name ILIKE ${p} OR COALESCE(short_name, '') ILIKE ${p} OR COALESCE(address, '') ILIKE ${p} OR COALESCE(sale_owner_name, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<CustomerDbRow>(
      `SELECT *
       FROM cic_license.customers
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(toCustomer);
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await dbQueryOne<CustomerDbRow>(
      "SELECT * FROM cic_license.customers WHERE id = $1",
      [id],
    );
    return row ? toCustomer(row) : null;
  }

  async findByTaxCode(taxCode: string): Promise<Customer | null> {
    const normalized = normalizeTaxCode(taxCode);
    const row = await dbQueryOne<CustomerDbRow>(
      "SELECT * FROM cic_license.customers WHERE UPPER(tax_code) = UPPER($1) LIMIT 1",
      [normalized],
    );
    return row ? toCustomer(row) : null;
  }

  async create(input: ParsedCreateCustomerInput): Promise<Customer> {
    const row = await dbQueryOne<CustomerDbRow>(
      `INSERT INTO cic_license.customers
        (tax_code, entity_type, company_name, short_name, company_role, province, address,
         representative_name, representative_title, phone, email, website, lead_unit,
         sale_owner_name, sale_owner_email, data_origin, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'manual',$16)
       RETURNING *`,
      [
        normalizeTaxCode(input.taxCode),
        input.entityType,
        input.companyName,
        input.shortName ?? null,
        input.companyRole,
        input.province ?? null,
        input.address ?? null,
        input.representativeName ?? null,
        input.representativeTitle ?? null,
        input.phone ?? null,
        input.email ?? null,
        input.website ?? null,
        input.leadUnit ?? null,
        input.saleOwnerName ?? null,
        input.saleOwnerEmail ?? null,
        input.note ?? null,
      ],
    );
    if (!row) {
      throw new Error("Không thể tạo hồ sơ khách hàng mới.");
    }
    return toCustomer(row);
  }

  async update(id: string, input: UpdateCustomerInput): Promise<Customer> {
    const current = await this.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy hồ sơ khách hàng cần cập nhật.");
    }

    const row = await dbQueryOne<CustomerDbRow>(
      `UPDATE cic_license.customers
       SET tax_code = $1,
           entity_type = $2,
           company_name = $3,
           short_name = $4,
           company_role = $5,
           province = $6,
           address = $7,
           representative_name = $8,
           representative_title = $9,
           phone = $10,
           email = $11,
           website = $12,
           lead_unit = $13,
           sale_owner_name = $14,
           sale_owner_email = $15,
           note = $16,
           updated_at = NOW()
       WHERE id = $17
       RETURNING *`,
      [
        input.taxCode ? normalizeTaxCode(input.taxCode) : current.taxCode,
        input.entityType ?? current.entityType,
        input.companyName ?? current.companyName,
        input.shortName !== undefined ? input.shortName : current.shortName,
        input.companyRole ?? current.companyRole,
        input.province !== undefined ? input.province : current.province,
        input.address !== undefined ? input.address : current.address,
        input.representativeName !== undefined
          ? input.representativeName
          : current.representativeName,
        input.representativeTitle !== undefined
          ? input.representativeTitle
          : current.representativeTitle,
        input.phone !== undefined ? input.phone : current.phone,
        input.email !== undefined ? input.email : current.email,
        input.website !== undefined ? input.website : current.website,
        input.leadUnit !== undefined ? input.leadUnit : current.leadUnit,
        input.saleOwnerName !== undefined ? input.saleOwnerName : current.saleOwnerName,
        input.saleOwnerEmail !== undefined ? input.saleOwnerEmail : current.saleOwnerEmail,
        input.note !== undefined ? input.note : current.note,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy hồ sơ khách hàng cần cập nhật.");
    }
    return toCustomer(row);
  }
}

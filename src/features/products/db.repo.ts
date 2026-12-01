import "server-only";
import {
  ProductSchema,
  type ParsedCreateProductInput,
  type Product,
  type UpdateProductInput,
} from "./schema";
import type { ProductFilter, ProductRepository } from "./repository";

interface ProductDbRow {
  id: string;
  code: string;
  name: string;
  vendor_name: string;
  category_name: string | null;
  version: string | null;
  license_model: string;
  delivery_method: string | null;
  expiry_mode: string;
  default_duration_months: number | null;
  unit_label: string;
  installer_url: string | null;
  guide_url: string | null;
  deactivation_note: string | null;
  status: string;
  data_origin: string;
  erp_product_id: string | null;
  note: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export function toProduct(row: ProductDbRow): Product {
  return ProductSchema.parse({
    id: row.id,
    code: row.code,
    name: row.name,
    vendorName: row.vendor_name,
    categoryName: row.category_name,
    version: row.version,
    licenseModel: row.license_model,
    deliveryMethod: row.delivery_method,
    expiryMode: row.expiry_mode,
    defaultDurationMonths: row.default_duration_months,
    unitLabel: row.unit_label,
    installerUrl: row.installer_url,
    guideUrl: row.guide_url,
    deactivationNote: row.deactivation_note,
    status: row.status,
    dataOrigin: row.data_origin,
    erpProductId: row.erp_product_id,
    note: row.note,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbProductRepository implements ProductRepository {
  async findAll(_filter?: ProductFilter): Promise<Product[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<Product | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByCode(_code: string): Promise<Product | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_input: ParsedCreateProductInput): Promise<Product> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(_id: string, _input: UpdateProductInput): Promise<Product> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

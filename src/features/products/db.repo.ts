import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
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
  async findAll(filter?: ProductFilter): Promise<Product[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.status && filter.status !== "all") {
      params.push(filter.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filter?.expiryMode && filter.expiryMode !== "all") {
      params.push(filter.expiryMode);
      conditions.push(`expiry_mode = $${params.length}`);
    }
    if (filter?.vendorName && filter.vendorName.trim().length > 0) {
      params.push(filter.vendorName.trim().toLowerCase());
      conditions.push(`LOWER(vendor_name) = $${params.length}`);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(code ILIKE ${p} OR name ILIKE ${p} OR vendor_name ILIKE ${p} OR COALESCE(category_name, '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<ProductDbRow>(
      `SELECT *
       FROM cic_license.products
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );
    return res.rows.map(toProduct);
  }

  async findById(id: string): Promise<Product | null> {
    const row = await dbQueryOne<ProductDbRow>(
      "SELECT * FROM cic_license.products WHERE id = $1",
      [id],
    );
    return row ? toProduct(row) : null;
  }

  async findByCode(code: string): Promise<Product | null> {
    const row = await dbQueryOne<ProductDbRow>(
      "SELECT * FROM cic_license.products WHERE LOWER(code) = $1 LIMIT 1",
      [code.trim().toLowerCase()],
    );
    return row ? toProduct(row) : null;
  }

  async create(input: ParsedCreateProductInput): Promise<Product> {
    const duration =
      input.expiryMode === "perpetual" ? null : (input.defaultDurationMonths ?? null);

    const row = await dbQueryOne<ProductDbRow>(
      `INSERT INTO cic_license.products
        (code, name, vendor_name, category_name, version, license_model, delivery_method,
         expiry_mode, default_duration_months, unit_label, installer_url, guide_url,
         deactivation_note, status, data_origin, erp_product_id, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING *`,
      [
        input.code,
        input.name,
        input.vendorName,
        input.categoryName ?? null,
        input.version ?? null,
        input.licenseModel,
        input.deliveryMethod ?? null,
        input.expiryMode,
        duration,
        input.unitLabel,
        input.installerUrl ?? null,
        input.guideUrl ?? null,
        input.deactivationNote ?? null,
        input.status,
        input.dataOrigin ?? "manual",
        input.erpProductId ?? null,
        input.note ?? null,
      ],
    );
    if (!row) {
      throw new Error("Không thể tạo sản phẩm phần mềm mới.");
    }
    return toProduct(row);
  }

  async update(id: string, input: UpdateProductInput): Promise<Product> {
    const current = await this.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy sản phẩm phần mềm cần cập nhật.");
    }

    const nextExpiryMode = input.expiryMode ?? current.expiryMode;
    const nextDuration =
      nextExpiryMode === "perpetual"
        ? null
        : input.defaultDurationMonths !== undefined
          ? input.defaultDurationMonths
          : current.defaultDurationMonths;

    const row = await dbQueryOne<ProductDbRow>(
      `UPDATE cic_license.products
       SET code = $1,
           name = $2,
           vendor_name = $3,
           category_name = $4,
           version = $5,
           license_model = $6,
           delivery_method = $7,
           expiry_mode = $8,
           default_duration_months = $9,
           unit_label = $10,
           installer_url = $11,
           guide_url = $12,
           deactivation_note = $13,
           status = $14,
           erp_product_id = $15,
           note = $16,
           updated_at = NOW()
       WHERE id = $17
       RETURNING *`,
      [
        input.code ?? current.code,
        input.name ?? current.name,
        input.vendorName ?? current.vendorName,
        input.categoryName !== undefined ? input.categoryName : current.categoryName,
        input.version !== undefined ? input.version : current.version,
        input.licenseModel ?? current.licenseModel,
        input.deliveryMethod !== undefined ? input.deliveryMethod : current.deliveryMethod,
        nextExpiryMode,
        nextDuration,
        input.unitLabel ?? current.unitLabel,
        input.installerUrl !== undefined ? input.installerUrl : current.installerUrl,
        input.guideUrl !== undefined ? input.guideUrl : current.guideUrl,
        input.deactivationNote !== undefined
          ? input.deactivationNote
          : current.deactivationNote,
        input.status ?? current.status,
        input.erpProductId !== undefined ? input.erpProductId : current.erpProductId,
        input.note !== undefined ? input.note : current.note,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy sản phẩm phần mềm cần cập nhật.");
    }
    return toProduct(row);
  }
}

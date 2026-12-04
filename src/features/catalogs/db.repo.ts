import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool";
import {
  CatalogItemSchema,
  type CatalogItem,
  type CatalogType,
  type CreateCatalogItemInput,
  type UpdateCatalogItemInput,
} from "./schema";
import type { CatalogFilter, CatalogRepository } from "./repository";

interface CatalogDbRow {
  id: string;
  catalog_type: string;
  code: string;
  name: string;
  meta_json: Record<string, unknown> | null;
  sort_order: number;
  is_active: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

export function toCatalogItem(row: CatalogDbRow): CatalogItem {
  return CatalogItemSchema.parse({
    id: row.id,
    catalogType: row.catalog_type,
    code: row.code,
    name: row.name,
    metaJson: row.meta_json ?? {},
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  });
}

export class DbCatalogRepository implements CatalogRepository {
  async findAll(filter?: CatalogFilter): Promise<CatalogItem[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.catalogType && filter.catalogType !== "all") {
      params.push(filter.catalogType);
      conditions.push(`catalog_type = $${params.length}`);
    }
    if (filter?.status === "active") {
      conditions.push("is_active = TRUE");
    } else if (filter?.status === "inactive") {
      conditions.push("is_active = FALSE");
    }
    if (filter?.search && filter.search.trim().length > 0) {
      params.push(`%${filter.search.trim()}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(code ILIKE ${p} OR name ILIKE ${p} OR COALESCE(meta_json->>'note', '') ILIKE ${p})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await dbQuery<CatalogDbRow>(
      `SELECT *
       FROM cic_license.license_catalogs
       ${whereClause}
       ORDER BY sort_order ASC, name ASC`,
      params,
    );
    return res.rows.map(toCatalogItem);
  }

  async findById(id: string): Promise<CatalogItem | null> {
    const row = await dbQueryOne<CatalogDbRow>(
      "SELECT * FROM cic_license.license_catalogs WHERE id = $1",
      [id],
    );
    return row ? toCatalogItem(row) : null;
  }

  async findByTypeAndCode(
    catalogType: CatalogType,
    code: string,
  ): Promise<CatalogItem | null> {
    const normalized = code.trim().toUpperCase();
    const row = await dbQueryOne<CatalogDbRow>(
      `SELECT *
       FROM cic_license.license_catalogs
       WHERE catalog_type = $1 AND UPPER(code) = $2
       LIMIT 1`,
      [catalogType, normalized],
    );
    return row ? toCatalogItem(row) : null;
  }

  async create(input: CreateCatalogItemInput): Promise<CatalogItem> {
    const row = await dbQueryOne<CatalogDbRow>(
      `INSERT INTO cic_license.license_catalogs
        (catalog_type, code, name, meta_json, sort_order, is_active)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)
       RETURNING *`,
      [
        input.catalogType,
        input.code,
        input.name,
        JSON.stringify(input.metaJson ?? {}),
        input.sortOrder ?? 0,
        input.isActive ?? true,
      ],
    );
    if (!row) {
      throw new Error("Không thể tạo mục danh mục mới.");
    }
    return toCatalogItem(row);
  }

  async update(id: string, input: UpdateCatalogItemInput): Promise<CatalogItem> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error("Không tìm thấy mục danh mục cần cập nhật.");
    }

    const mergedMeta =
      input.metaJson !== undefined
        ? { ...existing.metaJson, ...input.metaJson }
        : existing.metaJson;

    const row = await dbQueryOne<CatalogDbRow>(
      `UPDATE cic_license.license_catalogs
       SET code = $1,
           name = $2,
           meta_json = $3::jsonb,
           sort_order = $4,
           is_active = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        input.code ?? existing.code,
        input.name ?? existing.name,
        JSON.stringify(mergedMeta),
        input.sortOrder ?? existing.sortOrder,
        input.isActive ?? existing.isActive,
        id,
      ],
    );
    if (!row) {
      throw new Error("Không tìm thấy mục danh mục cần cập nhật.");
    }
    return toCatalogItem(row);
  }
}

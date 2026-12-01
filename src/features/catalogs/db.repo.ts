import "server-only";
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
  async findAll(_filter?: CatalogFilter): Promise<CatalogItem[]> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findById(_id: string): Promise<CatalogItem | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async findByTypeAndCode(
    _catalogType: CatalogType,
    _code: string,
  ): Promise<CatalogItem | null> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async create(_input: CreateCatalogItemInput): Promise<CatalogItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }

  async update(_id: string, _input: UpdateCatalogItemInput): Promise<CatalogItem> {
    throw new Error("NOT_IMPLEMENTED_YET: Connect PostgreSQL pool in Phase 5 (T5.4).");
  }
}

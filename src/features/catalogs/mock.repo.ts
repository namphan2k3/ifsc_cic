import "server-only";
import crypto from "node:crypto";
import rawCatalogs from "@/mocks/data/catalogs.json";
import {
  CatalogItemSchema,
  type CatalogItem,
  type CatalogType,
  type CreateCatalogItemInput,
  type UpdateCatalogItemInput,
} from "./schema";
import type { CatalogFilter, CatalogRepository } from "./repository";

const globalForCatalogs = globalThis as unknown as {
  __cicLicenseCatalogsStore?: CatalogItem[];
};

function getMemoryStore(): CatalogItem[] {
  if (!globalForCatalogs.__cicLicenseCatalogsStore) {
    globalForCatalogs.__cicLicenseCatalogsStore = (rawCatalogs as unknown[]).map((row) =>
      CatalogItemSchema.parse(row),
    );
  }
  return globalForCatalogs.__cicLicenseCatalogsStore;
}

export class MockCatalogRepository implements CatalogRepository {
  async findAll(filter?: CatalogFilter): Promise<CatalogItem[]> {
    let list = [...getMemoryStore()];

    if (filter?.catalogType && filter.catalogType !== "all") {
      list = list.filter((item) => item.catalogType === filter.catalogType);
    }
    if (filter?.status === "active") {
      list = list.filter((item) => item.isActive);
    } else if (filter?.status === "inactive") {
      list = list.filter((item) => !item.isActive);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      const q = filter.search.trim().toLowerCase();
      list = list.filter((item) => {
        const noteText = typeof item.metaJson.note === "string" ? item.metaJson.note.toLowerCase() : "";
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          noteText.includes(q)
        );
      });
    }

    return list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi"));
  }

  async findById(id: string): Promise<CatalogItem | null> {
    return getMemoryStore().find((item) => item.id === id) ?? null;
  }

  async findByTypeAndCode(
    catalogType: CatalogType,
    code: string,
  ): Promise<CatalogItem | null> {
    const normalized = code.trim().toUpperCase();
    return (
      getMemoryStore().find(
        (item) => item.catalogType === catalogType && item.code.toUpperCase() === normalized,
      ) ?? null
    );
  }

  async create(input: CreateCatalogItemInput): Promise<CatalogItem> {
    const now = new Date().toISOString();
    const created: CatalogItem = CatalogItemSchema.parse({
      id: crypto.randomUUID(),
      catalogType: input.catalogType,
      code: input.code,
      name: input.name,
      metaJson: input.metaJson ?? {},
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });
    getMemoryStore().push(created);
    return created;
  }

  async update(id: string, input: UpdateCatalogItemInput): Promise<CatalogItem> {
    const store = getMemoryStore();
    const index = store.findIndex((item) => item.id === id);
    const current = index === -1 ? undefined : store[index];
    if (!current) {
      throw new Error("Không tìm thấy mục danh mục cần cập nhật.");
    }
    const updated: CatalogItem = CatalogItemSchema.parse({
      ...current,
      code: input.code ?? current.code,
      name: input.name ?? current.name,
      metaJson: input.metaJson !== undefined ? { ...current.metaJson, ...input.metaJson } : current.metaJson,
      sortOrder: input.sortOrder ?? current.sortOrder,
      isActive: input.isActive ?? current.isActive,
      updatedAt: new Date().toISOString(),
    });
    store[index] = updated;
    return updated;
  }
}

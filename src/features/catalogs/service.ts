import "server-only";
import { getCatalogRepository } from "@/lib/repo-factory";
import {
  CreateCatalogItemInputSchema,
  UpdateCatalogItemInputSchema,
  type CatalogItem,
} from "./schema";
import type { CatalogFilter } from "./repository";

export const catalogsService = {
  async listCatalogs(filter?: CatalogFilter): Promise<CatalogItem[]> {
    const repo = getCatalogRepository();
    return repo.findAll(filter);
  },

  async createCatalogItem(rawInput: unknown): Promise<CatalogItem> {
    const parsed = CreateCatalogItemInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu danh mục không hợp lệ.");
    }

    const repo = getCatalogRepository();
    const existing = await repo.findByTypeAndCode(parsed.data.catalogType, parsed.data.code);
    if (existing) {
      throw new Error(`Mã danh mục "${parsed.data.code}" đã tồn tại trong nhóm này.`);
    }

    return repo.create(parsed.data);
  },

  async updateCatalogItem(id: string, rawInput: unknown): Promise<CatalogItem> {
    const parsed = UpdateCatalogItemInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật danh mục không hợp lệ.");
    }

    const repo = getCatalogRepository();
    const current = await repo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy mục danh mục cần cập nhật.");
    }

    if (parsed.data.code && parsed.data.code !== current.code) {
      const duplicate = await repo.findByTypeAndCode(current.catalogType, parsed.data.code);
      if (duplicate && duplicate.id !== id) {
        throw new Error(`Mã danh mục "${parsed.data.code}" đã tồn tại trong nhóm này.`);
      }
    }

    return repo.update(id, parsed.data);
  },
};

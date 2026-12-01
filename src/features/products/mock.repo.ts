import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawProducts from "@/mocks/data/products.json";
import {
  ProductSchema,
  type ParsedCreateProductInput,
  type Product,
  type UpdateProductInput,
} from "./schema";
import type { ProductFilter, ProductRepository } from "./repository";

const globalForProducts = globalThis as unknown as {
  __cicLicenseProductsStore?: Product[];
};

function getProductsStore(): Product[] {
  if (!globalForProducts.__cicLicenseProductsStore) {
    globalForProducts.__cicLicenseProductsStore = z.array(ProductSchema).parse(rawProducts);
  }
  return globalForProducts.__cicLicenseProductsStore;
}

export function resetMockProductsStoreForTest(): void {
  globalForProducts.__cicLicenseProductsStore = undefined;
}

export class MockProductRepository implements ProductRepository {
  async findAll(filter?: ProductFilter): Promise<Product[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const vendor = filter?.vendorName?.trim().toLowerCase() ?? "";
    const expiryMode = filter?.expiryMode ?? "all";
    const status = filter?.status ?? "all";

    return getProductsStore().filter((item) => {
      if (status !== "all" && item.status !== status) return false;
      if (expiryMode !== "all" && item.expiryMode !== expiryMode) return false;
      if (vendor && item.vendorName.toLowerCase() !== vendor) return false;
      if (q) {
        const matched =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.vendorName.toLowerCase().includes(q) ||
          (item.categoryName?.toLowerCase().includes(q) ?? false);
        if (!matched) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<Product | null> {
    return getProductsStore().find((item) => item.id === id) ?? null;
  }

  async findByCode(code: string): Promise<Product | null> {
    const normalized = code.trim().toLowerCase();
    return getProductsStore().find((item) => item.code.toLowerCase() === normalized) ?? null;
  }

  async create(input: ParsedCreateProductInput): Promise<Product> {
    const now = new Date().toISOString();
    const created = ProductSchema.parse({
      id: crypto.randomUUID(),
      code: input.code,
      name: input.name,
      vendorName: input.vendorName,
      categoryName: input.categoryName ?? null,
      version: input.version ?? null,
      licenseModel: input.licenseModel,
      deliveryMethod: input.deliveryMethod ?? null,
      expiryMode: input.expiryMode,
      defaultDurationMonths:
        input.expiryMode === "perpetual" ? null : (input.defaultDurationMonths ?? null),
      unitLabel: input.unitLabel,
      installerUrl: input.installerUrl ?? null,
      guideUrl: input.guideUrl ?? null,
      deactivationNote: input.deactivationNote ?? null,
      status: input.status,
      dataOrigin: input.dataOrigin ?? "manual",
      erpProductId: input.erpProductId ?? null,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    });
    const store = getProductsStore();
    store.unshift(created);
    return created;
  }

  async update(id: string, input: UpdateProductInput): Promise<Product> {
    const store = getProductsStore();
    const index = store.findIndex((item) => item.id === id);
    const current = index === -1 ? undefined : store[index];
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

    const updated = ProductSchema.parse({
      ...current,
      code: input.code ?? current.code,
      name: input.name ?? current.name,
      vendorName: input.vendorName ?? current.vendorName,
      categoryName:
        input.categoryName !== undefined ? input.categoryName : current.categoryName,
      version: input.version !== undefined ? input.version : current.version,
      licenseModel: input.licenseModel ?? current.licenseModel,
      deliveryMethod:
        input.deliveryMethod !== undefined ? input.deliveryMethod : current.deliveryMethod,
      expiryMode: nextExpiryMode,
      defaultDurationMonths: nextDuration,
      unitLabel: input.unitLabel ?? current.unitLabel,
      installerUrl:
        input.installerUrl !== undefined ? input.installerUrl : current.installerUrl,
      guideUrl: input.guideUrl !== undefined ? input.guideUrl : current.guideUrl,
      deactivationNote:
        input.deactivationNote !== undefined
          ? input.deactivationNote
          : current.deactivationNote,
      status: input.status ?? current.status,
      erpProductId:
        input.erpProductId !== undefined ? input.erpProductId : current.erpProductId,
      note: input.note !== undefined ? input.note : current.note,
      updatedAt: new Date().toISOString(),
    });

    store[index] = updated;
    return updated;
  }
}

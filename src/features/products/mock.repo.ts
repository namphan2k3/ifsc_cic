import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawProducts from "@/mocks/data/products.json";
import { ProductSchema, type CreateProductInput, type Product } from "./schema";
import type { ProductFilter, ProductRepository } from "./repository";

const initialProducts = z.array(ProductSchema).parse(rawProducts);

export class MockProductRepository implements ProductRepository {
  private items: Product[] = [...initialProducts];

  async findAll(filter?: ProductFilter): Promise<Product[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const vendor = filter?.vendorName?.trim().toLowerCase() ?? "";
    const status = filter?.status ?? "all";

    return this.items.filter((item) => {
      if (status !== "all" && item.status !== status) return false;
      if (vendor && item.vendorName.toLowerCase() !== vendor) return false;
      if (q) {
        const matched =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.vendorName.toLowerCase().includes(q);
        if (!matched) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<Product | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByCode(code: string): Promise<Product | null> {
    const normalized = code.trim().toLowerCase();
    return this.items.find((item) => item.code.toLowerCase() === normalized) ?? null;
  }

  async create(input: CreateProductInput): Promise<Product> {
    const now = new Date().toISOString();
    const created = ProductSchema.parse({
      id: crypto.randomUUID(),
      code: input.code,
      name: input.name,
      vendorName: input.vendorName,
      version: input.version ?? null,
      licenseModel: input.licenseModel,
      expiryMode: input.expiryMode,
      defaultDurationMonths: input.defaultDurationMonths ?? null,
      unitLabel: input.unitLabel,
      installerUrl: input.installerUrl ?? null,
      guideUrl: input.guideUrl ?? null,
      deactivationNote: input.deactivationNote ?? null,
      status: input.status,
      erpProductId: input.erpProductId ?? null,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    });
    this.items = [created, ...this.items];
    return created;
  }
}

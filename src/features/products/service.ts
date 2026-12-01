import "server-only";
import { getProductRepository } from "@/lib/repo-factory";
import { CreateProductInputSchema, type CreateProductInput, type Product } from "./schema";
import type { ProductFilter } from "./repository";

export const productsService = {
  async listProducts(filter?: ProductFilter): Promise<Product[]> {
    const repo = getProductRepository();
    return repo.findAll(filter);
  },

  async createProduct(rawInput: CreateProductInput): Promise<Product> {
    const input = CreateProductInputSchema.parse(rawInput);
    if (input.expiryMode === "fixed_months" && !input.defaultDurationMonths) {
      throw new Error("Sản phẩm tính hạn theo gói bắt buộc khai báo số tháng mặc định.");
    }

    const repo = getProductRepository();
    const existing = await repo.findByCode(input.code);
    if (existing) {
      throw new Error(`Mã sản phẩm "${input.code}" đã tồn tại trên hệ thống.`);
    }

    return repo.create(input);
  },
};

import "server-only";
import { getProductRepository } from "@/lib/repo-factory";
import {
  CreateProductInputSchema,
  UpdateProductInputSchema,
  type Product,
} from "./schema";
import type { ProductFilter } from "./repository";

export const productsService = {
  async listProducts(filter?: ProductFilter): Promise<Product[]> {
    const repo = getProductRepository();
    return repo.findAll(filter);
  },

  async createProduct(rawInput: unknown): Promise<Product> {
    const parsed = CreateProductInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu sản phẩm không hợp lệ.");
    }

    const input = parsed.data;
    if (input.expiryMode === "fixed_months" && !input.defaultDurationMonths) {
      throw new Error("Sản phẩm tính hạn theo gói bắt buộc khai báo số tháng mặc định.");
    }

    const repo = getProductRepository();
    const existing = await repo.findByCode(input.code);
    if (existing) {
      throw new Error(`Mã sản phẩm "${input.code}" đã tồn tại trên hệ thống.`);
    }

    return repo.create({
      ...input,
      defaultDurationMonths:
        input.expiryMode === "perpetual" ? null : (input.defaultDurationMonths ?? null),
    });
  },

  async updateProduct(id: string, rawInput: unknown): Promise<Product> {
    const parsed = UpdateProductInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật sản phẩm không hợp lệ.",
      );
    }

    const repo = getProductRepository();
    const current = await repo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy sản phẩm phần mềm cần cập nhật.");
    }

    const nextExpiryMode = parsed.data.expiryMode ?? current.expiryMode;
    const nextDuration =
      nextExpiryMode === "perpetual"
        ? null
        : parsed.data.defaultDurationMonths !== undefined
          ? parsed.data.defaultDurationMonths
          : current.defaultDurationMonths;

    if (nextExpiryMode === "fixed_months" && !nextDuration) {
      throw new Error("Sản phẩm tính hạn theo gói bắt buộc khai báo số tháng mặc định.");
    }

    if (parsed.data.code && parsed.data.code !== current.code) {
      const duplicate = await repo.findByCode(parsed.data.code);
      if (duplicate && duplicate.id !== id) {
        throw new Error(`Mã sản phẩm "${parsed.data.code}" đã tồn tại trên hệ thống.`);
      }
    }

    return repo.update(id, {
      ...parsed.data,
      defaultDurationMonths: nextExpiryMode === "perpetual" ? null : nextDuration,
    });
  },
};

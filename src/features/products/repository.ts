import type { CreateProductInput, Product } from "./schema";

export interface ProductFilter {
  search?: string;
  vendorName?: string;
  status?: "active" | "inactive" | "all";
}

export interface ProductRepository {
  findAll(filter?: ProductFilter): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
  findByCode(code: string): Promise<Product | null>;
  create(input: CreateProductInput): Promise<Product>;
}

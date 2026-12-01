import type {
  ExpiryMode,
  ParsedCreateProductInput,
  Product,
  UpdateProductInput,
} from "./schema";

export interface ProductFilter {
  search?: string;
  vendorName?: string;
  expiryMode?: ExpiryMode | "all";
  status?: "active" | "inactive" | "all";
}

export interface ProductRepository {
  findAll(filter?: ProductFilter): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
  findByCode(code: string): Promise<Product | null>;
  create(input: ParsedCreateProductInput): Promise<Product>;
  update(id: string, input: UpdateProductInput): Promise<Product>;
}

import type {
  CatalogItem,
  CatalogType,
  CreateCatalogItemInput,
  UpdateCatalogItemInput,
} from "./schema";

export interface CatalogFilter {
  catalogType?: CatalogType | "all";
  search?: string;
  status?: "all" | "active" | "inactive";
}

export interface CatalogRepository {
  findAll(filter?: CatalogFilter): Promise<CatalogItem[]>;
  findById(id: string): Promise<CatalogItem | null>;
  findByTypeAndCode(catalogType: CatalogType, code: string): Promise<CatalogItem | null>;
  create(input: CreateCatalogItemInput): Promise<CatalogItem>;
  update(id: string, input: UpdateCatalogItemInput): Promise<CatalogItem>;
}

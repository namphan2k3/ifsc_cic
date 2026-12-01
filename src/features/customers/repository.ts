import type {
  CompanyRole,
  EntityType,
  ParsedCreateCustomerInput,
  Customer,
  UpdateCustomerInput,
} from "./schema";

export interface CustomerFilter {
  search?: string;
  entityType?: EntityType | "all";
  companyRole?: CompanyRole | "all";
  province?: string;
}

export interface CustomerRepository {
  findAll(filter?: CustomerFilter): Promise<Customer[]>;
  findById(id: string): Promise<Customer | null>;
  findByTaxCode(taxCode: string): Promise<Customer | null>;
  create(input: ParsedCreateCustomerInput): Promise<Customer>;
  update(id: string, input: UpdateCustomerInput): Promise<Customer>;
}

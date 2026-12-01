import type { CompanyRole, CreateCustomerInput, Customer } from "./schema";

export interface CustomerFilter {
  search?: string;
  companyRole?: CompanyRole | "all";
  province?: string;
}

export interface CustomerRepository {
  findAll(filter?: CustomerFilter): Promise<Customer[]>;
  findById(id: string): Promise<Customer | null>;
  findByTaxCode(taxCode: string): Promise<Customer | null>;
  create(input: CreateCustomerInput): Promise<Customer>;
}

import "server-only";
import { getCustomerRepository } from "@/lib/repo-factory";
import { normalizeTaxCode } from "@/lib/erp-seam";
import { CreateCustomerInputSchema, type Customer } from "./schema";
import type { CustomerFilter } from "./repository";

export const customersService = {
  async listCustomers(filter?: CustomerFilter): Promise<Customer[]> {
    const repo = getCustomerRepository();
    return repo.findAll(filter);
  },

  async getCustomerById(id: string): Promise<Customer | null> {
    const repo = getCustomerRepository();
    return repo.findById(id);
  },

  async createCustomer(rawInput: unknown): Promise<Customer> {
    const parsed = CreateCustomerInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Thông tin khách hàng không hợp lệ.");
    }

    const repo = getCustomerRepository();
    const normTax = normalizeTaxCode(parsed.data.taxCode);
    const existing = await repo.findByTaxCode(normTax);
    if (existing) {
      throw new Error(
        `Mã số thuế "${normTax}" đã tồn tại trên hệ thống (${existing.companyName}).`,
      );
    }

    return repo.create({
      ...parsed.data,
      taxCode: normTax,
    });
  },
};

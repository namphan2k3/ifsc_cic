import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawCustomers from "@/mocks/data/customers.json";
import { normalizeTaxCode } from "@/lib/erp-seam";
import { CustomerSchema, type CreateCustomerInput, type Customer } from "./schema";
import type { CustomerFilter, CustomerRepository } from "./repository";

const initialCustomers = z.array(CustomerSchema).parse(rawCustomers);

export class MockCustomerRepository implements CustomerRepository {
  private items: Customer[] = initialCustomers.map((c) => ({ ...c }));

  async findAll(filter?: CustomerFilter): Promise<Customer[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const role = filter?.companyRole ?? "all";
    const prov = filter?.province?.trim().toLowerCase() ?? "";

    return this.items.filter((item) => {
      if (role !== "all" && item.companyRole !== role) return false;
      if (prov && (item.province?.toLowerCase() ?? "") !== prov) return false;
      if (q) {
        const matched =
          item.taxCode.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          (item.shortName?.toLowerCase().includes(q) ?? false);
        if (!matched) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<Customer | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByTaxCode(taxCode: string): Promise<Customer | null> {
    const norm = normalizeTaxCode(taxCode);
    return this.items.find((item) => normalizeTaxCode(item.taxCode) === norm) ?? null;
  }

  async create(input: CreateCustomerInput): Promise<Customer> {
    const now = new Date().toISOString();
    const created = CustomerSchema.parse({
      id: crypto.randomUUID(),
      taxCode: normalizeTaxCode(input.taxCode),
      entityType: input.entityType,
      companyName: input.companyName,
      shortName: input.shortName ?? null,
      companyRole: input.companyRole,
      province: input.province ?? null,
      address: input.address ?? null,
      representativeName: input.representativeName ?? null,
      representativeTitle: input.representativeTitle ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      website: input.website ?? null,
      leadUnit: input.leadUnit ?? null,
      saleOwnerName: input.saleOwnerName ?? null,
      saleOwnerEmail: input.saleOwnerEmail ?? null,
      dataOrigin: "manual",
      erpCompanyId: null,
      erpSyncedAt: null,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    });
    this.items = [created, ...this.items];
    return created;
  }
}

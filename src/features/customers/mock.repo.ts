import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawCustomers from "@/mocks/data/customers.json";
import { normalizeTaxCode } from "@/lib/erp-seam";
import {
  CustomerSchema,
  type ParsedCreateCustomerInput,
  type Customer,
  type UpdateCustomerInput,
} from "./schema";
import type { CustomerFilter, CustomerRepository } from "./repository";

const globalForCustomers = globalThis as unknown as {
  __cicLicenseCustomersStore?: Customer[];
};

function getCustomersStore(): Customer[] {
  if (!globalForCustomers.__cicLicenseCustomersStore) {
    globalForCustomers.__cicLicenseCustomersStore = z
      .array(CustomerSchema)
      .parse(rawCustomers);
  }
  return globalForCustomers.__cicLicenseCustomersStore;
}

export function resetMockCustomersStoreForTest(): void {
  globalForCustomers.__cicLicenseCustomersStore = undefined;
}

export class MockCustomerRepository implements CustomerRepository {
  async findAll(filter?: CustomerFilter): Promise<Customer[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const entityType = filter?.entityType ?? "all";
    const role = filter?.companyRole ?? "all";
    const prov = filter?.province?.trim().toLowerCase() ?? "";

    return getCustomersStore().filter((item) => {
      if (entityType !== "all" && item.entityType !== entityType) return false;
      if (role !== "all" && item.companyRole !== role) return false;
      if (prov && (item.province?.toLowerCase() ?? "") !== prov) return false;
      if (q) {
        const matched =
          item.taxCode.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          (item.shortName?.toLowerCase().includes(q) ?? false) ||
          (item.address?.toLowerCase().includes(q) ?? false) ||
          (item.saleOwnerName?.toLowerCase().includes(q) ?? false);
        if (!matched) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<Customer | null> {
    return getCustomersStore().find((item) => item.id === id) ?? null;
  }

  async findByTaxCode(taxCode: string): Promise<Customer | null> {
    const norm = normalizeTaxCode(taxCode);
    return (
      getCustomersStore().find((item) => normalizeTaxCode(item.taxCode) === norm) ?? null
    );
  }

  async create(input: ParsedCreateCustomerInput): Promise<Customer> {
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
    getCustomersStore().unshift(created);
    return created;
  }

  async update(id: string, input: UpdateCustomerInput): Promise<Customer> {
    const store = getCustomersStore();
    const index = store.findIndex((item) => item.id === id);
    const current = index === -1 ? undefined : store[index];
    if (!current) {
      throw new Error("Không tìm thấy hồ sơ khách hàng cần cập nhật.");
    }

    const updated = CustomerSchema.parse({
      ...current,
      taxCode: input.taxCode ? normalizeTaxCode(input.taxCode) : current.taxCode,
      entityType: input.entityType ?? current.entityType,
      companyName: input.companyName ?? current.companyName,
      shortName: input.shortName !== undefined ? input.shortName : current.shortName,
      companyRole: input.companyRole ?? current.companyRole,
      province: input.province !== undefined ? input.province : current.province,
      address: input.address !== undefined ? input.address : current.address,
      representativeName:
        input.representativeName !== undefined
          ? input.representativeName
          : current.representativeName,
      representativeTitle:
        input.representativeTitle !== undefined
          ? input.representativeTitle
          : current.representativeTitle,
      phone: input.phone !== undefined ? input.phone : current.phone,
      email: input.email !== undefined ? input.email : current.email,
      website: input.website !== undefined ? input.website : current.website,
      leadUnit: input.leadUnit !== undefined ? input.leadUnit : current.leadUnit,
      saleOwnerName:
        input.saleOwnerName !== undefined ? input.saleOwnerName : current.saleOwnerName,
      saleOwnerEmail:
        input.saleOwnerEmail !== undefined ? input.saleOwnerEmail : current.saleOwnerEmail,
      note: input.note !== undefined ? input.note : current.note,
      updatedAt: new Date().toISOString(),
    });
    store[index] = updated;
    return updated;
  }
}

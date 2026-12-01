import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import rawContracts from "@/mocks/data/contracts.json";
import { normalizeContractCode } from "@/lib/erp-seam";
import {
  ContractSchema,
  type Contract,
  type ParsedCreateContractInput,
  type UpdateContractInput,
} from "./schema";
import type { ContractFilter, ContractRepository } from "./repository";

const globalForContracts = globalThis as unknown as {
  __cicLicenseContractsStore?: Contract[];
};

function getContractsStore(): Contract[] {
  if (!globalForContracts.__cicLicenseContractsStore) {
    globalForContracts.__cicLicenseContractsStore = z
      .array(ContractSchema)
      .parse(rawContracts);
  }
  return globalForContracts.__cicLicenseContractsStore;
}

export function resetMockContractsStoreForTest(): void {
  globalForContracts.__cicLicenseContractsStore = undefined;
}

export class MockContractRepository implements ContractRepository {
  async findAll(filter?: ContractFilter): Promise<Contract[]> {
    const q = filter?.search?.trim().toLowerCase() ?? "";
    const status = filter?.status ?? "all";
    const year = filter?.year?.trim() ?? "";

    return getContractsStore().filter((item) => {
      if (status !== "all" && item.contractStatus !== status) return false;
      if (year && year !== "all" && !(item.signedDate?.startsWith(year) ?? false)) {
        return false;
      }
      if (q) {
        const hitItem = item.items.some((i) =>
          i.productNameSnapshot.toLowerCase().includes(q),
        );
        const hit =
          item.contractCode.toLowerCase().includes(q) ||
          (item.saleOwnerName?.toLowerCase().includes(q) ?? false) ||
          (item.saleOwnerEmail?.toLowerCase().includes(q) ?? false) ||
          hitItem;
        if (!hit) return false;
      }
      return true;
    });
  }

  async findById(id: string): Promise<Contract | null> {
    return getContractsStore().find((c) => c.id === id) ?? null;
  }

  async findByCode(contractCode: string): Promise<Contract | null> {
    const norm = normalizeContractCode(contractCode);
    return (
      getContractsStore().find(
        (c) => normalizeContractCode(c.contractCode) === norm,
      ) ?? null
    );
  }

  async create(input: ParsedCreateContractInput): Promise<Contract> {
    const now = new Date().toISOString();
    const contractId = crypto.randomUUID();
    const created = ContractSchema.parse({
      id: contractId,
      contractCode: normalizeContractCode(input.contractCode),
      customerId: input.customerId,
      buyerCustomerId: null,
      signedDate: input.signedDate ?? null,
      contractStatus: input.contractStatus,
      leadUnit: input.leadUnit ?? null,
      saleOwnerName: input.saleOwnerName ?? null,
      saleOwnerEmail: input.saleOwnerEmail ?? null,
      dataOrigin: "manual",
      erpContractId: null,
      erpSyncedAt: null,
      erpRawSnapshot: null,
      note: input.note ?? null,
      docsCount: 0,
      items: input.items.map((row) => ({
        id: crypto.randomUUID(),
        contractId,
        productId: row.productId ?? null,
        productNameSnapshot: row.productNameSnapshot,
        vendorSupplier: row.vendorSupplier ?? null,
        deliveryMethod: row.deliveryMethod ?? null,
        version: row.version ?? null,
        licenseDurationLabel: row.licenseDurationLabel ?? null,
        warrantyInfo: row.warrantyInfo ?? null,
        quantity: row.quantity,
        issuedCount: 0,
        createdAt: now,
      })),
      createdAt: now,
      updatedAt: now,
    });
    getContractsStore().unshift(created);
    return created;
  }

  async update(id: string, input: UpdateContractInput): Promise<Contract> {
    const store = getContractsStore();
    const index = store.findIndex((c) => c.id === id);
    const current = index === -1 ? undefined : store[index];
    if (!current) {
      throw new Error("Không tìm thấy hợp đồng cần cập nhật.");
    }

    const now = new Date().toISOString();
    const existingItemMap = new Map(current.items.map((it) => [it.id, it]));

    const nextItems = input.items
      ? input.items.map((row) => {
          const prev = row.id ? existingItemMap.get(row.id) : undefined;
          return {
            id: prev?.id ?? crypto.randomUUID(),
            contractId: current.id,
            productId: row.productId !== undefined ? row.productId : (prev?.productId ?? null),
            productNameSnapshot: row.productNameSnapshot,
            vendorSupplier:
              row.vendorSupplier !== undefined
                ? row.vendorSupplier
                : (prev?.vendorSupplier ?? null),
            deliveryMethod:
              row.deliveryMethod !== undefined
                ? row.deliveryMethod
                : (prev?.deliveryMethod ?? null),
            version: row.version !== undefined ? row.version : (prev?.version ?? null),
            licenseDurationLabel:
              row.licenseDurationLabel !== undefined
                ? row.licenseDurationLabel
                : (prev?.licenseDurationLabel ?? null),
            warrantyInfo:
              row.warrantyInfo !== undefined
                ? row.warrantyInfo
                : (prev?.warrantyInfo ?? null),
            quantity: row.quantity,
            issuedCount: prev?.issuedCount ?? 0,
            createdAt: prev?.createdAt ?? now,
          };
        })
      : current.items;

    const updated = ContractSchema.parse({
      ...current,
      contractCode: input.contractCode
        ? normalizeContractCode(input.contractCode)
        : current.contractCode,
      customerId: input.customerId ?? current.customerId,
      signedDate: input.signedDate !== undefined ? input.signedDate : current.signedDate,
      contractStatus: input.contractStatus ?? current.contractStatus,
      leadUnit: input.leadUnit !== undefined ? input.leadUnit : current.leadUnit,
      saleOwnerName:
        input.saleOwnerName !== undefined ? input.saleOwnerName : current.saleOwnerName,
      saleOwnerEmail:
        input.saleOwnerEmail !== undefined ? input.saleOwnerEmail : current.saleOwnerEmail,
      note: input.note !== undefined ? input.note : current.note,
      items: nextItems,
      updatedAt: now,
    });

    store[index] = updated;
    return updated;
  }

  async adjustItemIssuedCount(
    contractId: string,
    contractItemId: string,
    delta: number,
  ): Promise<void> {
    const store = getContractsStore();
    const index = store.findIndex((c) => c.id === contractId);
    const current = index === -1 ? undefined : store[index];
    if (!current) return;

    const updatedItems = current.items.map((it) =>
      it.id === contractItemId
        ? { ...it, issuedCount: Math.max(0, it.issuedCount + delta) }
        : it,
    );
    store[index] = {
      ...current,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    };
  }
}

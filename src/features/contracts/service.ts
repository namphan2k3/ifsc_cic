import "server-only";
import {
  getContractRepository,
  getCustomerRepository,
  getHandoverDocumentRepository,
} from "@/lib/repo-factory";
import { normalizeContractCode } from "@/lib/erp-seam";
import {
  CreateContractInputSchema,
  UpdateContractInputSchema,
  type Contract,
  type ContractListItem,
} from "./schema";
import type { ContractFilter } from "./repository";

function buildContractListItem(
  contract: Contract,
  companyName: string,
  taxCode: string,
): ContractListItem {
  const totalQuantity = contract.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalIssued = contract.items.reduce((sum, item) => sum + item.issuedCount, 0);
  const hasOverIssuedItem = contract.items.some((item) => item.issuedCount > item.quantity);
  return {
    contract,
    companyName,
    taxCode,
    totalQuantity,
    totalIssued,
    hasOverIssuedItem,
  };
}

export const contractsService = {
  async listContracts(filter?: ContractFilter): Promise<ContractListItem[]> {
    const [contracts, customers, allDocs] = await Promise.all([
      getContractRepository().findAll(filter),
      getCustomerRepository().findAll(),
      getHandoverDocumentRepository().findAll(),
    ]);
    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const docsCountByContractId = new Map<string, number>();
    for (const d of allDocs) {
      if (d.contractId) {
        docsCountByContractId.set(
          d.contractId,
          (docsCountByContractId.get(d.contractId) ?? 0) + 1,
        );
      }
    }

    return contracts.map((contract) => {
      const cust = customerMap.get(contract.customerId);
      const liveDocsCount = docsCountByContractId.get(contract.id) ?? 0;
      return buildContractListItem(
        { ...contract, docsCount: liveDocsCount },
        cust?.companyName ?? "Đơn vị không xác định",
        cust?.taxCode ?? "—",
      );
    });
  },

  async createContract(rawInput: unknown): Promise<ContractListItem> {
    const parsed = CreateContractInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu hợp đồng không hợp lệ.",
      );
    }

    const customer = await getCustomerRepository().findById(parsed.data.customerId);
    if (!customer) {
      throw new Error("Không tìm thấy đơn vị khách hàng được chọn.");
    }

    const repo = getContractRepository();
    const normCode = normalizeContractCode(parsed.data.contractCode);
    const duplicate = await repo.findByCode(normCode);
    if (duplicate) {
      throw new Error(`Số Hợp đồng "${normCode}" đã tồn tại trên hệ thống.`);
    }

    const created = await repo.create({
      ...parsed.data,
      contractCode: normCode,
    });
    return buildContractListItem(created, customer.companyName, customer.taxCode);
  },

  async updateContract(id: string, rawInput: unknown): Promise<ContractListItem> {
    const parsed = UpdateContractInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật hợp đồng không hợp lệ.",
      );
    }

    const repo = getContractRepository();
    const current = await repo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy hợp đồng cần cập nhật.");
    }

    const totalIssued = current.items.reduce((sum, it) => sum + it.issuedCount, 0);

    // BR-2.5.5: Block cancellation if contract already has issued keys
    if (parsed.data.contractStatus === "cancelled" && totalIssued > 0) {
      throw new Error(
        `Không thể hủy hợp đồng "${current.contractCode}" vì đã phát sinh ${totalIssued} Key đang hoạt động.`,
      );
    }

    // BR-2.5.5: Lock customerId when issued keys or handover docs exist
    if (
      parsed.data.customerId &&
      parsed.data.customerId !== current.customerId &&
      (totalIssued > 0 || current.docsCount > 0)
    ) {
      throw new Error(
        "Không thể đổi đơn vị khách hàng khi hợp đồng đã phát sinh Key hoặc Biên bản bàn giao.",
      );
    }

    // BR-2.5.5: Lock productId & forbid deleting any contract_item with issuedCount > 0
    if (parsed.data.items) {
      const incomingById = new Map(
        parsed.data.items.filter((it) => it.id).map((it) => [it.id as string, it]),
      );
      for (const oldItem of current.items) {
        if (oldItem.issuedCount > 0) {
          const matched = incomingById.get(oldItem.id);
          if (!matched) {
            throw new Error(
              `Không thể xóa dòng sản phẩm "${oldItem.productNameSnapshot}" vì đã cấp ${oldItem.issuedCount} Key.`,
            );
          }
          if (
            matched.productId !== undefined &&
            matched.productId !== oldItem.productId
          ) {
            throw new Error(
              `Không thể đổi sản phẩm của dòng "${oldItem.productNameSnapshot}" vì đã phát sinh Key.`,
            );
          }
        }
      }
    }

    if (parsed.data.contractCode) {
      const normCode = normalizeContractCode(parsed.data.contractCode);
      if (normCode !== normalizeContractCode(current.contractCode)) {
        const duplicate = await repo.findByCode(normCode);
        if (duplicate && duplicate.id !== id) {
          throw new Error(`Số Hợp đồng "${normCode}" đã tồn tại trên hệ thống.`);
        }
      }
    }

    const updated = await repo.update(id, parsed.data);
    const customer = await getCustomerRepository().findById(updated.customerId);
    return buildContractListItem(
      updated,
      customer?.companyName ?? "Đơn vị không xác định",
      customer?.taxCode ?? "—",
    );
  },
};

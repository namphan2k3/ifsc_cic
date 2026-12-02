import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/support-requests.json";
import {
  DuplicateActiveTicketError,
  SupportRequestSchema,
  type CreateSupportRequestRecord,
  type SupportRequest,
  type SupportRequestStatus,
  type SupportRequestType,
} from "./schema";
import type {
  SupportRequestFilter,
  SupportRequestRepository,
} from "./repository";

const globalForSupport = globalThis as typeof globalThis & {
  __cicSupportRequestsStore?: SupportRequest[];
};

function loadStore(): SupportRequest[] {
  if (!globalForSupport.__cicSupportRequestsStore) {
    globalForSupport.__cicSupportRequestsStore = (seedData as unknown[]).map(
      (row) => SupportRequestSchema.parse(row),
    );
  }
  return globalForSupport.__cicSupportRequestsStore;
}

export function resetMockSupportRequestsStoreForTest(): void {
  globalForSupport.__cicSupportRequestsStore = undefined;
}

function nextTicketCode(store: SupportRequest[], year: number): string {
  const prefix = `YC-${year}-`;
  let maxSeq = 0;
  for (const item of store) {
    if (item.ticketCode.startsWith(prefix)) {
      const seq = Number.parseInt(item.ticketCode.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export class MockSupportRequestRepository implements SupportRequestRepository {
  async findAll(filter?: SupportRequestFilter): Promise<SupportRequest[]> {
    return [...loadStore()]
      .filter((item) => {
        if (filter?.customerId && item.customerId !== filter.customerId) {
          return false;
        }
        if (filter?.status && filter.status !== "all" && item.status !== filter.status) {
          return false;
        }
        if (
          filter?.requestType &&
          filter.requestType !== "all" &&
          item.requestType !== filter.requestType
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findById(id: string): Promise<SupportRequest | null> {
    return loadStore().find((item) => item.id === id) ?? null;
  }

  async findActiveByKeyAndType(
    licenseKeyId: string,
    requestType: SupportRequestType,
  ): Promise<SupportRequest | null> {
    return (
      loadStore().find(
        (item) =>
          item.licenseKeyId === licenseKeyId &&
          item.requestType === requestType &&
          (item.status === "open" || item.status === "processing"),
      ) ?? null
    );
  }

  async countOpenByCustomer(customerId: string): Promise<number> {
    return loadStore().filter(
      (item) =>
        item.customerId === customerId &&
        (item.status === "open" || item.status === "processing"),
    ).length;
  }

  async create(entry: CreateSupportRequestRecord): Promise<SupportRequest> {
    const store = loadStore();
    if (entry.licenseKeyId) {
      const dup = store.find(
        (item) =>
          item.licenseKeyId === entry.licenseKeyId &&
          item.requestType === entry.requestType &&
          (item.status === "open" || item.status === "processing"),
      );
      if (dup) {
        throw new DuplicateActiveTicketError(dup.id, dup.ticketCode);
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const created = SupportRequestSchema.parse({
      id: randomUUID(),
      ticketCode: nextTicketCode(store, now.getUTCFullYear()),
      customerId: entry.customerId,
      contactId: entry.contactId,
      licenseKeyId: entry.licenseKeyId,
      requestType: entry.requestType,
      subject: entry.subject,
      description: entry.description,
      oldPcInfo: entry.oldPcInfo,
      newPcInfo: entry.newPcInfo,
      status: "open",
      adminReply: null,
      handledBy: null,
      resolvedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    store.push(created);
    return created;
  }

  async closeByPortal(id: string, customerId: string): Promise<SupportRequest> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing || existing.customerId !== customerId) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ thuộc đơn vị của bạn.");
    }
    if (existing.status !== "open" && existing.status !== "resolved") {
      throw new Error(
        "Chỉ có thể đóng yêu cầu khi đang ở trạng thái Mới tiếp nhận hoặc Đã xử lý.",
      );
    }
    const updated: SupportRequest = {
      ...existing,
      status: "closed",
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async updateByAdmin(
    id: string,
    patch: {
      status: SupportRequestStatus;
      adminReply: string | null;
      handledBy: string;
      resolvedAt: string | null;
    },
  ): Promise<SupportRequest> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy yêu cầu hỗ trợ.");
    }
    const updated: SupportRequest = {
      ...existing,
      status: patch.status,
      adminReply: patch.adminReply !== null ? patch.adminReply : existing.adminReply,
      handledBy: patch.handledBy,
      resolvedAt: patch.resolvedAt ?? existing.resolvedAt,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }
}

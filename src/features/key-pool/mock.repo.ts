import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/key-pool.json";
import { canonicalKeyCode } from "@/lib/erp-seam";
import {
  KeyPoolItemSchema,
  type KeyPoolBatchInsertEntry,
  type KeyPoolBulkUpdatePatch,
  type KeyPoolFifoRequest,
  type KeyPoolItem,
} from "./schema";
import type { KeyPoolFilter, KeyPoolRepository } from "./repository";

const globalForKeyPool = globalThis as typeof globalThis & {
  __cicLicenseKeyPoolStore?: KeyPoolItem[];
};

function loadStore(): KeyPoolItem[] {
  if (!globalForKeyPool.__cicLicenseKeyPoolStore) {
    globalForKeyPool.__cicLicenseKeyPoolStore = (seedData as unknown[]).map((row) =>
      KeyPoolItemSchema.parse(row),
    );
  }
  return globalForKeyPool.__cicLicenseKeyPoolStore;
}

export function resetMockKeyPoolStoreForTest(): void {
  globalForKeyPool.__cicLicenseKeyPoolStore = undefined;
}

function normalizeOptionalLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.toLowerCase() : null;
}

export class MockKeyPoolRepository implements KeyPoolRepository {
  async findAll(filter?: KeyPoolFilter): Promise<KeyPoolItem[]> {
    const items = [...loadStore()];
    const q = filter?.search?.trim().toLowerCase();

    return items
      .filter((item) => {
        if (filter?.productId && filter.productId !== "all" && item.productId !== filter.productId) {
          return false;
        }
        if (filter?.status && filter.status !== "all" && item.poolStatus !== filter.status) {
          return false;
        }
        if (filter?.version && filter.version !== "all" && item.version !== filter.version) {
          return false;
        }
        if (q) {
          const hit =
            item.keyCode.toLowerCase().includes(q) ||
            (item.version?.toLowerCase().includes(q) ?? false) ||
            (item.licenseTypeLabel?.toLowerCase().includes(q) ?? false) ||
            (item.importedBy?.toLowerCase().includes(q) ?? false) ||
            (item.note?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findById(id: string): Promise<KeyPoolItem | null> {
    return loadStore().find((item) => item.id === id) ?? null;
  }

  async findActiveCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>> {
    const lookup = new Set(canonicalCodes.map((c) => c.toUpperCase()));
    const activeMatches = new Set<string>();
    for (const item of loadStore()) {
      if (item.poolStatus === "retired") continue;
      const canon = canonicalKeyCode(item.keyCode);
      if (lookup.has(canon)) {
        activeMatches.add(canon);
      }
    }
    return activeMatches;
  }

  async createBatch(entries: KeyPoolBatchInsertEntry[]): Promise<KeyPoolItem[]> {
    const store = loadStore();
    const activeSet = new Set(
      store
        .filter((item) => item.poolStatus !== "retired")
        .map((item) => canonicalKeyCode(item.keyCode)),
    );

    const seenInBatch = new Set<string>();
    for (const entry of entries) {
      const canon = canonicalKeyCode(entry.keyCode);
      if (activeSet.has(canon) || seenInBatch.has(canon)) {
        throw new Error(`Mã License Key "${entry.keyCode}" đã tồn tại trong Kho.`);
      }
      seenInBatch.add(canon);
    }

    const baseTime = Date.now();
    const created: KeyPoolItem[] = entries.map((entry, idx) => {
      const ts = new Date(baseTime + idx).toISOString();
      return KeyPoolItemSchema.parse({
        id: randomUUID(),
        productId: entry.productId,
        keyCode: entry.keyCode,
        version: entry.version,
        licenseTypeLabel: entry.licenseTypeLabel,
        poolStatus: "in_stock",
        vendorStatus: "initialized",
        expiredAt: entry.expiredAt,
        allocatedLicenseKeyId: null,
        allocatedAt: null,
        importedBy: entry.importedBy,
        note: entry.note,
        createdAt: ts,
        updatedAt: ts,
      });
    });

    store.push(...created);
    return created;
  }

  async updateNote(id: string, note: string | null): Promise<KeyPoolItem> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    const updated: KeyPoolItem = {
      ...existing,
      note,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async retire(id: string, note?: string | null): Promise<KeyPoolItem> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    if (existing.poolStatus === "allocated") {
      throw new Error("Không thể hủy Key đã xuất cấp cho khách hàng từ màn Kho.");
    }
    if (existing.poolStatus === "retired") {
      throw new Error("Key này đã ở trạng thái hủy khỏi kho.");
    }

    const updated: KeyPoolItem = {
      ...existing,
      poolStatus: "retired",
      note: note !== undefined ? note : existing.note,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async bulkUpdateInStock(
    ids: string[],
    patch: KeyPoolBulkUpdatePatch,
  ): Promise<KeyPoolItem[]> {
    const uniqueIds = Array.from(new Set(ids));
    const store = loadStore();
    const indices: number[] = [];

    for (const id of uniqueIds) {
      const idx = store.findIndex((item) => item.id === id);
      if (idx < 0) {
        throw new Error("Một số bản ghi Key được chọn không còn tồn tại trong Kho.");
      }
      if (store[idx]!.poolStatus !== "in_stock") {
        throw new Error(
          `Key "${store[idx]!.keyCode}" không ở trạng thái Trong kho — chỉ được sửa hàng loạt các Key chưa xuất cấp.`,
        );
      }
      indices.push(idx);
    }

    const now = new Date().toISOString();
    const updatedList: KeyPoolItem[] = [];
    for (const idx of indices) {
      const prev = store[idx]!;
      const next: KeyPoolItem = {
        ...prev,
        productId: patch.productId !== undefined ? patch.productId : prev.productId,
        version: patch.version !== undefined ? patch.version : prev.version,
        licenseTypeLabel:
          patch.licenseTypeLabel !== undefined
            ? patch.licenseTypeLabel
            : prev.licenseTypeLabel,
        expiredAt: patch.expiredAt !== undefined ? patch.expiredAt : prev.expiredAt,
        note: patch.note !== undefined ? patch.note : prev.note,
        updatedAt: now,
      };
      store[idx] = next;
      updatedList.push(next);
    }
    return updatedList;
  }

  async bulkRetireInStock(ids: string[], note?: string | null): Promise<KeyPoolItem[]> {
    const uniqueIds = Array.from(new Set(ids));
    const store = loadStore();
    const indices: number[] = [];

    for (const id of uniqueIds) {
      const idx = store.findIndex((item) => item.id === id);
      if (idx < 0) {
        throw new Error("Một số bản ghi Key được chọn không còn tồn tại trong Kho.");
      }
      if (store[idx]!.poolStatus === "allocated") {
        throw new Error(
          `Key "${store[idx]!.keyCode}" đã xuất cấp cho khách hàng — không thể hủy từ màn Kho.`,
        );
      }
      if (store[idx]!.poolStatus === "retired") {
        throw new Error(`Key "${store[idx]!.keyCode}" đã ở trạng thái hủy khỏi kho.`);
      }
      indices.push(idx);
    }

    const now = new Date().toISOString();
    const updatedList: KeyPoolItem[] = [];
    for (const idx of indices) {
      const prev = store[idx]!;
      const next: KeyPoolItem = {
        ...prev,
        poolStatus: "retired",
        note: note !== undefined && note !== null ? note : prev.note,
        updatedAt: now,
      };
      store[idx] = next;
      updatedList.push(next);
    }
    return updatedList;
  }

  async withdrawFifo(
    request: KeyPoolFifoRequest,
    allocateToLicenseKeyId?: string | null,
  ): Promise<KeyPoolItem[]> {
    const store = loadStore();
    const targetVersion = normalizeOptionalLabel(request.version);
    const targetLicenseType = normalizeOptionalLabel(request.licenseTypeLabel);

    const eligible = store
      .filter((item) => {
        if (item.poolStatus !== "in_stock") return false;
        if (item.productId !== request.productId) return false;
        if (targetVersion && normalizeOptionalLabel(item.version) !== targetVersion) {
          return false;
        }
        if (
          targetLicenseType &&
          normalizeOptionalLabel(item.licenseTypeLabel) !== targetLicenseType
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    if (eligible.length < request.quantity) {
      throw new Error(
        `Kho chỉ còn ${eligible.length} Key phù hợp sẵn sàng (yêu cầu rút ${request.quantity}).`,
      );
    }

    const now = new Date().toISOString();
    const picked = eligible.slice(0, request.quantity);
    const updatedItems: KeyPoolItem[] = [];

    for (const item of picked) {
      const idx = store.findIndex((s) => s.id === item.id);
      const updated: KeyPoolItem = {
        ...item,
        poolStatus: "allocated",
        allocatedLicenseKeyId: allocateToLicenseKeyId ?? null,
        allocatedAt: now,
        updatedAt: now,
      };
      store[idx] = updated;
      updatedItems.push(updated);
    }

    return updatedItems;
  }

  async markAllocated(id: string, licenseKeyId: string): Promise<KeyPoolItem> {
    const store = loadStore();
    const idx = store.findIndex((item) => item.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    const updated: KeyPoolItem = {
      ...existing,
      poolStatus: "allocated",
      allocatedLicenseKeyId: licenseKeyId,
      allocatedAt: existing.allocatedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store[idx] = updated;
    return updated;
  }

  async returnToPoolByLicenseKeyId(licenseKeyId: string): Promise<KeyPoolItem | null> {
    const store = loadStore();
    const idx = store.findIndex((item) => item.allocatedLicenseKeyId === licenseKeyId);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) return null;

    const updated: KeyPoolItem = {
      ...existing,
      poolStatus: "in_stock",
      allocatedLicenseKeyId: null,
      allocatedAt: null,
      updatedAt: new Date().toISOString(),
    };
    store[idx] = updated;
    return updated;
  }

  async updateVendorCheckResult(
    id: string,
    patch: { vendorStatus: KeyPoolItem["vendorStatus"]; expiredAt?: string | null },
  ): Promise<KeyPoolItem> {
    const store = loadStore();
    const idx = store.findIndex((item) => item.id === id);
    const existing = idx >= 0 ? store[idx] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi Key trong kho.");
    }
    // BR-5.2.1 No-Null-Overwrite
    const nextExpiredAt =
      patch.expiredAt !== undefined && patch.expiredAt !== null
        ? patch.expiredAt
        : existing.expiredAt;
    const updated: KeyPoolItem = {
      ...existing,
      vendorStatus: patch.vendorStatus,
      expiredAt: nextExpiredAt,
      updatedAt: new Date().toISOString(),
    };
    store[idx] = updated;
    return updated;
  }
}

import "server-only";
import { randomUUID } from "node:crypto";
import { canonicalKeyCode } from "@/lib/erp-seam";
import {
  LicenseKeySchema,
  type CreateLicenseKeyEntry,
  type InternalKeyCreateEntry,
  type InternalKeyUpdatePatch,
  type LicenseKey,
  type PortalAllocationPatch,
  type SelfCheckinOverwritePayload,
  type UpdateCustomerKeyInput,
} from "./schema";
import type { LicenseKeyFilter, LicenseKeyRepository } from "./repository";
import {
  buildInternalKeyRecord,
  loadLicenseKeysStore as loadStore,
  patchAdminSupportKeySyncRecord,
  patchInternalKeyRecord,
  patchVendorSyncRecord,
  resetMockLicenseKeysStoreForTest,
} from "./mock-store";

export { resetMockLicenseKeysStoreForTest };

export class MockLicenseKeyRepository implements LicenseKeyRepository {
  async findAll(filter?: LicenseKeyFilter): Promise<LicenseKey[]> {
    const items = [...loadStore()];
    const q = filter?.search?.trim().toLowerCase();

    return items
      .filter((item) => {
        if (
          filter?.isCicProvided !== undefined &&
          item.isCicProvided !== filter.isCicProvided
        ) {
          return false;
        }
        if (filter?.customerId && filter.customerId !== "all" && item.customerId !== filter.customerId) {
          return false;
        }
        if (filter?.contractId && filter.contractId !== "all" && item.contractId !== filter.contractId) {
          return false;
        }
        if (filter?.productId && filter.productId !== "all" && item.productId !== filter.productId) {
          return false;
        }
        if (
          filter?.vendorStatus &&
          filter.vendorStatus !== "all" &&
          item.vendorStatus !== filter.vendorStatus
        ) {
          return false;
        }
        if (q) {
          const hit =
            item.keyCode.toLowerCase().includes(q) ||
            (item.pcName?.toLowerCase().includes(q) ?? false) ||
            (item.macAddress?.toLowerCase().includes(q) ?? false) ||
            (item.endUserName?.toLowerCase().includes(q) ?? false) ||
            (item.department?.toLowerCase().includes(q) ?? false) ||
            (item.adminNote?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findById(id: string): Promise<LicenseKey | null> {
    return loadStore().find((item) => item.id === id) ?? null;
  }

  async findActiveCicCanonicalCodes(canonicalCodes: string[]): Promise<Set<string>> {
    const lookup = new Set(canonicalCodes.map((c) => c.toUpperCase()));
    const matches = new Set<string>();
    for (const item of loadStore()) {
      if (!item.isCicProvided || item.vendorStatus === "revoked") continue;
      const canon = canonicalKeyCode(item.keyCode);
      if (lookup.has(canon)) {
        matches.add(canon);
      }
    }
    return matches;
  }

  async createBatch(entries: CreateLicenseKeyEntry[]): Promise<LicenseKey[]> {
    const store = loadStore();
    const activeCicCodes = new Set(
      store
        .filter((k) => k.isCicProvided && k.vendorStatus !== "revoked")
        .map((k) => canonicalKeyCode(k.keyCode)),
    );

    const seenInBatch = new Set<string>();
    for (const entry of entries) {
      if (!entry.isCicProvided) continue;
      const canon = canonicalKeyCode(entry.keyCode);
      if (activeCicCodes.has(canon) || seenInBatch.has(canon)) {
        throw new Error(
          `Mã License Key "${entry.keyCode}" đang được cấp cho khách hàng khác (chưa thu hồi).`,
        );
      }
      seenInBatch.add(canon);
    }

    const baseTime = Date.now();
    const created: LicenseKey[] = entries.map((entry, idx) => {
      const ts = new Date(baseTime + idx).toISOString();
      return LicenseKeySchema.parse({
        id: randomUUID(),
        customerId: entry.customerId,
        contractId: entry.contractId,
        contractItemId: entry.contractItemId,
        isCicProvided: entry.isCicProvided,
        productId: entry.productId,
        customProductName: null,
        customVendorName: null,
        customVendorContact: null,
        keyCode: entry.keyCode,
        deliveryMethod: entry.deliveryMethod,
        licenseTypeLabel: entry.licenseTypeLabel,
        version: entry.version,
        warrantyInfo: entry.warrantyInfo,
        vendorStatus: entry.vendorStatus ?? "activated",
        issuedAt: entry.issuedAt,
        activatedAt: null,
        expiredAt: entry.expiredAt,
        lastCheckedAt: null,
        saleOwnerEmail: entry.saleOwnerEmail,
        adminNote: entry.adminNote,
        usageStatus: "unused",
        pcName: null,
        macAddress: null,
        endUserName: null,
        endUserEmail: null,
        endUserPhone: null,
        department: null,
        customerNote: null,
        updatedByActor: entry.updatedByActor,
        checkinTokenHash: null,
        checkinExpiresAt: null,
        checkinCompletedAt: null,
        linkedIssuedDocs: [],
        createdAt: ts,
        updatedAt: ts,
      });
    });

    store.push(...created);
    return created;
  }

  async updateAdminFields(
    id: string,
    input: UpdateCustomerKeyInput,
    actorName: string,
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi License Key.");
    }
    if (existing.vendorStatus === "revoked") {
      throw new Error("Key đã thu hồi không thể chỉnh sửa trạng thái trực tiếp.");
    }

    const updated: LicenseKey = {
      ...existing,
      vendorStatus: input.vendorStatus ?? existing.vendorStatus,
      issuedAt: input.issuedAt !== undefined ? input.issuedAt : existing.issuedAt,
      expiredAt: input.expiredAt !== undefined ? input.expiredAt : existing.expiredAt,
      warrantyInfo:
        input.warrantyInfo !== undefined ? input.warrantyInfo : existing.warrantyInfo,
      adminNote: input.adminNote !== undefined ? input.adminNote : existing.adminNote,
      updatedByActor: actorName,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async revoke(id: string, reason: string, actorName: string): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi License Key.");
    }
    if (existing.vendorStatus === "revoked") {
      throw new Error("Bản ghi License Key này đã được thu hồi trước đó.");
    }

    const now = new Date().toISOString();
    const reasonEntry = `[Thu hồi ${now.slice(0, 10)} - ${actorName}]: ${reason.trim()}`;
    const combinedNote = existing.adminNote
      ? `${existing.adminNote}\n${reasonEntry}`
      : reasonEntry;

    const updated: LicenseKey = {
      ...existing,
      vendorStatus: "revoked",
      adminNote: combinedNote.slice(0, 1000),
      // Burn any pending self-checkin token immediately (`BR-3.2.5`)
      checkinTokenHash: null,
      checkinExpiresAt: null,
      updatedByActor: actorName,
      updatedAt: now,
    };
    store[index] = updated;
    return updated;
  }

  async updatePortalAllocation(
    id: string,
    customerId: string,
    patch: PortalAllocationPatch,
    actorName: string,
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (
      !existing ||
      existing.customerId !== customerId ||
      !existing.isCicProvided ||
      existing.vendorStatus === "revoked"
    ) {
      throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
    }

    const updated: LicenseKey = {
      ...existing,
      usageStatus: patch.usageStatus ?? existing.usageStatus,
      pcName: patch.pcName !== undefined ? patch.pcName : existing.pcName,
      macAddress: patch.macAddress !== undefined ? patch.macAddress : existing.macAddress,
      endUserName: patch.endUserName !== undefined ? patch.endUserName : existing.endUserName,
      endUserEmail:
        patch.endUserEmail !== undefined ? patch.endUserEmail : existing.endUserEmail,
      endUserPhone:
        patch.endUserPhone !== undefined ? patch.endUserPhone : existing.endUserPhone,
      department: patch.department !== undefined ? patch.department : existing.department,
      customerNote:
        patch.customerNote !== undefined ? patch.customerNote : existing.customerNote,
      updatedByActor: actorName,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async updatePortalAllocationBatch(
    customerId: string,
    updates: Array<{ id: string; patch: PortalAllocationPatch }>,
    actorName: string,
  ): Promise<LicenseKey[]> {
    const results: LicenseKey[] = [];
    for (const item of updates) {
      const updated = await this.updatePortalAllocation(
        item.id,
        customerId,
        item.patch,
        actorName,
      );
      results.push(updated);
    }
    return results;
  }

  async setCheckinTokenHash(
    id: string,
    customerId: string,
    tokenHash: string,
    expiresAtIso: string,
    actorName: string,
  ): Promise<{ key: LicenseKey; replacedExisting: boolean }> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (
      !existing ||
      existing.customerId !== customerId ||
      !existing.isCicProvided ||
      existing.vendorStatus === "revoked"
    ) {
      throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
    }

    const nowMs = Date.now();
    const replacedExisting = Boolean(
      existing.checkinTokenHash &&
        existing.checkinExpiresAt &&
        new Date(existing.checkinExpiresAt).getTime() > nowMs,
    );

    const updated: LicenseKey = {
      ...existing,
      checkinTokenHash: tokenHash,
      checkinExpiresAt: expiresAtIso,
      updatedByActor: actorName,
      updatedAt: new Date(nowMs).toISOString(),
    };
    store[index] = updated;
    return { key: updated, replacedExisting };
  }

  async clearCheckinTokenHash(
    id: string,
    customerId: string,
    actorName: string,
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (
      !existing ||
      existing.customerId !== customerId ||
      !existing.isCicProvided
    ) {
      throw new Error("Không tìm thấy bản quyền CIC hợp lệ thuộc đơn vị của bạn.");
    }

    const updated: LicenseKey = {
      ...existing,
      checkinTokenHash: null,
      checkinExpiresAt: null,
      updatedByActor: actorName,
      updatedAt: new Date().toISOString(),
    };
    store[index] = updated;
    return updated;
  }

  async findActiveByCheckinTokenHash(
    tokenHash: string,
    nowIso: string,
  ): Promise<LicenseKey | null> {
    const nowMs = new Date(nowIso).getTime();
    return (
      loadStore().find(
        (item) =>
          item.isCicProvided &&
          item.vendorStatus !== "revoked" &&
          item.checkinTokenHash === tokenHash &&
          item.checkinExpiresAt !== null &&
          new Date(item.checkinExpiresAt).getTime() > nowMs,
      ) ?? null
    );
  }

  async consumeCheckinTokenAndUpdate(
    tokenHash: string,
    nowIso: string,
    payload: SelfCheckinOverwritePayload,
  ): Promise<LicenseKey | null> {
    const store = loadStore();
    const nowMs = new Date(nowIso).getTime();
    const index = store.findIndex(
      (item) =>
        item.isCicProvided &&
        item.vendorStatus !== "revoked" &&
        item.checkinTokenHash === tokenHash &&
        item.checkinExpiresAt !== null &&
        new Date(item.checkinExpiresAt).getTime() > nowMs,
    );
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) return null;

    // Strict full overwrite (`BR-4.3.3` & `Section 7 #3`): NO COALESCE, customerNote = null, burn token
    const updated: LicenseKey = {
      ...existing,
      usageStatus: "in_use",
      pcName: payload.pcName,
      macAddress: payload.macAddress,
      endUserName: payload.endUserName,
      endUserEmail: payload.endUserEmail,
      endUserPhone: payload.endUserPhone,
      department: payload.department,
      customerNote: null,
      checkinTokenHash: null,
      checkinExpiresAt: null,
      checkinCompletedAt: nowIso,
      updatedByActor: "self_checkin",
      updatedAt: nowIso,
    };
    store[index] = updated;
    return updated;
  }

  async countInternalKeysByCustomer(customerId: string): Promise<number> {
    return loadStore().filter(
      (item) => item.customerId === customerId && !item.isCicProvided,
    ).length;
  }

  async createInternalKeysBatch(
    customerId: string,
    entries: InternalKeyCreateEntry[],
    actorName: string,
  ): Promise<LicenseKey[]> {
    const store = loadStore();
    const baseTime = Date.now();
    const created = entries.map((entry, idx) =>
      buildInternalKeyRecord(
        customerId,
        entry,
        actorName,
        new Date(baseTime + idx).toISOString(),
      ),
    );
    store.push(...created);
    return created;
  }

  async updateInternalKey(
    id: string,
    customerId: string,
    patch: InternalKeyUpdatePatch,
    actorName: string,
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing || existing.customerId !== customerId || existing.isCicProvided) {
      throw new Error(
        "Không tìm thấy phần mềm tự quản lý hợp lệ thuộc đơn vị của bạn.",
      );
    }
    const updated = patchInternalKeyRecord(existing, patch, actorName);
    store[index] = updated;
    return updated;
  }

  async deleteInternalKey(id: string, customerId: string): Promise<void> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing || existing.customerId !== customerId || existing.isCicProvided) {
      throw new Error(
        "Không tìm thấy phần mềm tự quản lý hợp lệ thuộc đơn vị của bạn.",
      );
    }
    store.splice(index, 1);
  }

  async applyAdminSupportKeySync(
    id: string,
    customerId: string,
    action: "set_maintenance" | "clear_to_unused",
    actorName: string,
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing || existing.customerId !== customerId || !existing.isCicProvided) {
      throw new Error("Không tìm thấy bản quyền CIC liên kết với yêu cầu hỗ trợ.");
    }
    const updated = patchAdminSupportKeySyncRecord(existing, action, actorName);
    store[index] = updated;
    return updated;
  }

  async applyVendorSyncUpdate(
    id: string,
    patch: {
      vendorStatus?: LicenseKey["vendorStatus"];
      activatedAt?: string | null;
      expiredAt?: string | null;
      lastCheckedAt: string;
    },
  ): Promise<LicenseKey> {
    const store = loadStore();
    const index = store.findIndex((item) => item.id === id);
    const existing = index >= 0 ? store[index] : undefined;
    if (!existing) throw new Error("Không tìm thấy bản quyền để cập nhật đồng bộ hãng.");
    const updated = patchVendorSyncRecord(existing, patch);
    store[index] = updated;
    return updated;
  }
}

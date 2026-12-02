import "server-only";
import { randomUUID } from "node:crypto";
import seedData from "@/mocks/data/license-keys.json";
import { computeEffectiveVendorStatus } from "@/lib/license-status";
import {
  LicenseKeySchema,
  type InternalKeyCreateEntry,
  type InternalKeyUpdatePatch,
  type LicenseKey,
} from "./schema";

const globalForLicenseKeys = globalThis as typeof globalThis & {
  __cicLicenseKeysStore?: LicenseKey[];
};

export function loadLicenseKeysStore(): LicenseKey[] {
  if (!globalForLicenseKeys.__cicLicenseKeysStore) {
    globalForLicenseKeys.__cicLicenseKeysStore = (seedData as unknown[]).map((row) =>
      LicenseKeySchema.parse(row),
    );
  }
  return globalForLicenseKeys.__cicLicenseKeysStore;
}

export function resetMockLicenseKeysStoreForTest(): void {
  globalForLicenseKeys.__cicLicenseKeysStore = undefined;
}

export function buildInternalKeyRecord(
  customerId: string,
  entry: InternalKeyCreateEntry,
  actorName: string,
  ts: string,
): LicenseKey {
  const vendorStatus = computeEffectiveVendorStatus("activated", entry.expiredAt);
  return LicenseKeySchema.parse({
    id: randomUUID(),
    customerId,
    contractId: null,
    contractItemId: null,
    isCicProvided: false,
    productId: null,
    customProductName: entry.customProductName,
    customVendorName: entry.customVendorName,
    customVendorContact: entry.customVendorContact,
    keyCode: entry.keyCode,
    deliveryMethod: null,
    licenseTypeLabel: entry.licenseTypeLabel,
    version: entry.version,
    warrantyInfo: null,
    vendorStatus,
    issuedAt: entry.issuedAt,
    activatedAt: null,
    expiredAt: entry.expiredAt,
    lastCheckedAt: null,
    saleOwnerEmail: null,
    adminNote: null,
    usageStatus: entry.usageStatus,
    pcName: entry.pcName,
    macAddress: entry.macAddress,
    endUserName: entry.endUserName,
    endUserEmail: entry.endUserEmail,
    endUserPhone: entry.endUserPhone,
    department: entry.department,
    customerNote: entry.customerNote,
    updatedByActor: actorName,
    checkinTokenHash: null,
    checkinExpiresAt: null,
    checkinCompletedAt: null,
    linkedIssuedDocs: [],
    createdAt: ts,
    updatedAt: ts,
  });
}

export function patchInternalKeyRecord(
  existing: LicenseKey,
  patch: InternalKeyUpdatePatch,
  actorName: string,
): LicenseKey {
  const nextExpiredAt =
    patch.expiredAt !== undefined ? patch.expiredAt : existing.expiredAt;
  return {
    ...existing,
    customProductName:
      patch.customProductName !== undefined
        ? patch.customProductName
        : existing.customProductName,
    customVendorName:
      patch.customVendorName !== undefined
        ? patch.customVendorName
        : existing.customVendorName,
    customVendorContact:
      patch.customVendorContact !== undefined
        ? patch.customVendorContact
        : existing.customVendorContact,
    keyCode: patch.keyCode !== undefined ? patch.keyCode : existing.keyCode,
    version: patch.version !== undefined ? patch.version : existing.version,
    licenseTypeLabel:
      patch.licenseTypeLabel !== undefined
        ? patch.licenseTypeLabel
        : existing.licenseTypeLabel,
    issuedAt: patch.issuedAt !== undefined ? patch.issuedAt : existing.issuedAt,
    expiredAt: nextExpiredAt,
    vendorStatus: computeEffectiveVendorStatus("activated", nextExpiredAt),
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
}

export function patchVendorSyncRecord(
  existing: LicenseKey,
  patch: {
    vendorStatus?: LicenseKey["vendorStatus"];
    activatedAt?: string | null;
    expiredAt?: string | null;
    lastCheckedAt: string;
  },
): LicenseKey {
  // BR-5.2.1 No-Null-Overwrite: never erase an existing expiredAt with null from vendor API
  const nextExpiredAt =
    patch.expiredAt !== undefined && patch.expiredAt !== null
      ? patch.expiredAt
      : existing.expiredAt;
  const nextActivatedAt =
    patch.activatedAt !== undefined && patch.activatedAt !== null
      ? patch.activatedAt
      : existing.activatedAt;
  const baseStatus = patch.vendorStatus ?? existing.vendorStatus;
  const effectiveStatus = computeEffectiveVendorStatus(baseStatus, nextExpiredAt);

  return {
    ...existing,
    vendorStatus: effectiveStatus,
    activatedAt: nextActivatedAt,
    expiredAt: nextExpiredAt,
    lastCheckedAt: patch.lastCheckedAt,
    updatedAt: new Date().toISOString(),
  };
}

export function patchAdminSupportKeySyncRecord(
  existing: LicenseKey,
  action: "set_maintenance" | "clear_to_unused",
  actorName: string,
): LicenseKey {
  const now = new Date().toISOString();
  if (action === "set_maintenance") {
    return {
      ...existing,
      usageStatus: "maintenance",
      updatedByActor: actorName,
      updatedAt: now,
    };
  }
  return {
    ...existing,
    usageStatus: "unused",
    pcName: null,
    macAddress: null,
    endUserName: null,
    endUserEmail: null,
    endUserPhone: null,
    department: null,
    updatedByActor: actorName,
    updatedAt: now,
  };
}

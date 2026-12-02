import { normalizeMacAddress } from "@/lib/csv-utils";
import type {
  LicenseKey,
  LicenseUsageStatus,
  PortalAllocationPatch,
} from "@/features/license-keys/schema";

export function parseUsageStatusLabel(
  raw: string | undefined,
): LicenseUsageStatus | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (v === "unused" || v.includes("chưa gán") || v.includes("chưa dùng")) {
    return "unused";
  }
  if (
    v === "in_use" ||
    v.includes("đã gán") ||
    v.includes("đang sử dụng") ||
    v.includes("đang dùng")
  ) {
    return "in_use";
  }
  if (v === "maintenance" || v.includes("bảo trì") || v.includes("đổi máy")) {
    return "maintenance";
  }
  return undefined;
}

export function resolveColumnIndex(headers: string[], aliases: string[]): number {
  const normHeaders = headers.map((h) => h.trim().toLowerCase());
  for (let i = 0; i < normHeaders.length; i += 1) {
    const header = normHeaders[i] ?? "";
    if (aliases.some((a) => header === a || header.includes(a))) {
      return i;
    }
  }
  return -1;
}

export function buildFinalAllocationPatch(
  existing: LicenseKey,
  rawPatch: {
    usageStatus?: LicenseUsageStatus;
    pcName?: string | null;
    macAddress?: string | null;
    endUserName?: string | null;
    endUserEmail?: string | null;
    endUserPhone?: string | null;
    department?: string | null;
    customerNote?: string | null;
    clearMachineInfo?: boolean;
  },
): PortalAllocationPatch {
  if (rawPatch.clearMachineInfo) {
    return {
      usageStatus: "unused",
      pcName: null,
      macAddress: null,
      endUserName: null,
      endUserEmail: null,
      endUserPhone: null,
      department: null,
      customerNote: null,
    };
  }

  const nextPcName =
    rawPatch.pcName !== undefined ? rawPatch.pcName : existing.pcName;
  const nextMac =
    rawPatch.macAddress !== undefined
      ? normalizeMacAddress(rawPatch.macAddress)
      : existing.macAddress;
  const nextEndUser =
    rawPatch.endUserName !== undefined
      ? rawPatch.endUserName
      : existing.endUserName;

  // `BR-4.2.2` & `BD-16`: 2-way auto-inference for machine allocation status:
  // 1) Filling `pcName` or `endUserName` on an `unused` key -> auto switch to `in_use` ("Đã gán máy")
  // 2) Clearing `pcName`, `macAddress`, and `endUserName` -> auto revert to `unused` ("Chưa gán máy")
  //    unless the user explicitly selected `maintenance` ("Bảo trì / Đổi máy")
  let nextUsageStatus = rawPatch.usageStatus ?? existing.usageStatus;
  const hasMachineOrUser = Boolean(
    (nextPcName && nextPcName.trim().length > 0) ||
      (nextEndUser && nextEndUser.trim().length > 0),
  );
  const hasAnyMachineIdentity = Boolean(
    hasMachineOrUser || (nextMac && nextMac.trim().length > 0),
  );
  const touchedMachineFields =
    rawPatch.pcName !== undefined ||
    rawPatch.macAddress !== undefined ||
    rawPatch.endUserName !== undefined;

  if (nextUsageStatus === "unused" && hasMachineOrUser) {
    nextUsageStatus = "in_use";
  } else if (
    touchedMachineFields &&
    nextUsageStatus === "in_use" &&
    rawPatch.usageStatus !== "maintenance" &&
    !hasAnyMachineIdentity
  ) {
    nextUsageStatus = "unused";
  }

  return {
    usageStatus: nextUsageStatus,
    pcName: rawPatch.pcName !== undefined ? nextPcName : undefined,
    macAddress: rawPatch.macAddress !== undefined ? nextMac : undefined,
    endUserName: rawPatch.endUserName !== undefined ? nextEndUser : undefined,
    endUserEmail: rawPatch.endUserEmail,
    endUserPhone: rawPatch.endUserPhone,
    department: rawPatch.department,
    customerNote: rawPatch.customerNote,
  };
}

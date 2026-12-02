import { normalizeMacAddress } from "@/lib/csv-utils";
import type { LicenseKey, LicenseUsageStatus } from "@/features/license-keys/schema";

export const INTERNAL_KEY_QUOTA_LIMIT = 3000;
export const MAX_INTERNAL_IMPORT_ROWS = 2000;

export function normalizeDateIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dmy) {
    const dd = (dmy[1] ?? "01").padStart(2, "0");
    const mm = (dmy[2] ?? "01").padStart(2, "0");
    return `${dmy[3]}-${mm}-${dd}T00:00:00.000Z`;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed;
  return null;
}

export function buildKeyPcPair(
  keyCode: string,
  pcName: string | null | undefined,
): string | null {
  const cleanPc = pcName?.trim();
  if (!cleanPc) return null;
  return `${keyCode.trim().toUpperCase()}::${cleanPc.toUpperCase()}`;
}

export function detectSoftDuplicateKeys(
  items: LicenseKey[],
): Set<string> {
  const pairCount = new Map<string, number>();
  for (const item of items) {
    const pair = buildKeyPcPair(item.keyCode, item.pcName);
    if (!pair) continue;
    pairCount.set(pair, (pairCount.get(pair) ?? 0) + 1);
  }
  const duplicatedIds = new Set<string>();
  for (const item of items) {
    const pair = buildKeyPcPair(item.keyCode, item.pcName);
    if (pair && (pairCount.get(pair) ?? 0) > 1) {
      duplicatedIds.add(item.id);
    }
  }
  return duplicatedIds;
}

export function inferInternalUsageStatus(params: {
  explicitStatus?: LicenseUsageStatus;
  currentStatus?: LicenseUsageStatus;
  pcName: string | null;
  macAddress: string | null;
  endUserName: string | null;
  touchedMachineFields: boolean;
}): LicenseUsageStatus {
  const {
    explicitStatus,
    currentStatus = "unused",
    pcName,
    macAddress,
    endUserName,
    touchedMachineFields,
  } = params;
  let next: LicenseUsageStatus = explicitStatus ?? currentStatus;
  const hasMachineOrUser = Boolean(
    (pcName && pcName.trim().length > 0) ||
      (endUserName && endUserName.trim().length > 0),
  );
  const hasAnyIdentity = Boolean(
    hasMachineOrUser || (macAddress && macAddress.trim().length > 0),
  );

  if (next === "unused" && hasMachineOrUser) {
    next = "in_use";
  } else if (
    touchedMachineFields &&
    next === "in_use" &&
    explicitStatus !== "maintenance" &&
    !hasAnyIdentity
  ) {
    next = "unused";
  }
  return next;
}

export function cleanMac(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return normalizeMacAddress(raw);
}

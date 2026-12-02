import { siteConfig } from "@/config/site";
import type { LicenseVendorStatus } from "@/features/license-keys/schema";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Unified effective vendor status calculation (`BR-4.1.5`):
 * Shared across Portal KPIs, Portal tables, and Admin tables so KPI counts
 * and filtered table results NEVER drift out of sync even before nightly scans run.
 */
export function computeEffectiveVendorStatus(
  vendorStatus: LicenseVendorStatus,
  expiredAt: string | null,
  now: Date = new Date(),
): LicenseVendorStatus {
  if (vendorStatus === "revoked") return "revoked";
  if (!expiredAt) return vendorStatus;

  const expMs = new Date(expiredAt).getTime();
  if (Number.isNaN(expMs)) return vendorStatus;

  const diffDays = Math.ceil((expMs - now.getTime()) / MS_PER_DAY);
  if (diffDays < 0) return "expired";
  if (diffDays <= siteConfig.defaults.expiringSoonThresholdDays) {
    return "expiring_soon";
  }
  return vendorStatus;
}

export function daysUntilExpiry(
  expiredAt: string | null,
  now: Date = new Date(),
): number | null {
  if (!expiredAt) return null;
  const expMs = new Date(expiredAt).getTime();
  if (Number.isNaN(expMs)) return null;
  return Math.ceil((expMs - now.getTime()) / MS_PER_DAY);
}

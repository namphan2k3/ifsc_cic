import { siteConfig } from "@/config/site";
import type { LicenseVendorStatus } from "@/features/license-keys/schema";
import type { ExpiryMode } from "@/features/products/schema";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type PortalLegalStatus = "valid" | "expiring_soon" | "expired" | "revoked";

export const PORTAL_LEGAL_STATUS_LABELS: Record<PortalLegalStatus, string> = {
  valid: "Đang hiệu lực",
  expiring_soon: "Sắp hết hạn",
  expired: "Đã hết hạn",
  revoked: "Đã thu hồi",
};

export const PORTAL_LEGAL_STATUS_BADGE: Record<PortalLegalStatus, string> = {
  valid: "bg-emerald-50 text-emerald-700",
  expiring_soon: "bg-amber-50 text-amber-700",
  expired: "bg-slate-200/80 text-slate-600",
  revoked: "bg-rose-50 text-rose-700",
};

/**
 * Maps effective vendor status into the 4 clean legal validity states displayed on
 * the Customer Portal (`BD-16`): removes "Chưa kích hoạt" / "Đang hoạt động" overlap
 * with the separate Machine Allocation column.
 */
export function resolvePortalLegalStatus(
  effectiveStatus: LicenseVendorStatus,
): PortalLegalStatus {
  if (effectiveStatus === "revoked") return "revoked";
  if (effectiveStatus === "expired") return "expired";
  if (effectiveStatus === "expiring_soon") return "expiring_soon";
  return "valid";
}

/**
 * Unified effective vendor status calculation (`BR-4.1.5` & `BD-16`):
 * - Revoked always stays `revoked`.
 * - Any key with an explicit `expiredAt` is NEVER returned as `initialized`
 *   (subscription clock is already running → `activated` / `expiring_soon` / `expired`).
 * - Keys without `expiredAt` preserve `vendorStatus` (`initialized` only valid for
 *   `vendor_api` keys awaiting first activation before an expiry date is assigned).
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
  return "activated";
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

function formatDateDdMmYyyy(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Formats legal validity text for Decree 30/2020/NĐ-CP Handover Documents (`BBBG-CIC`),
 * Usage Certificates (`GXN-CIC`), DOCX exports, and public `/verify/[code]` (`BD-16`).
 */
export function formatLicenseValidityForDocument(params: {
  expiryMode?: ExpiryMode | null;
  defaultDurationMonths?: number | null;
  vendorStatus?: LicenseVendorStatus | null;
  issuedAt?: string | null;
  expiredAt?: string | null;
}): string {
  const { expiryMode, defaultDurationMonths, vendorStatus, issuedAt, expiredAt } = params;

  if (expiredAt) {
    const end = formatDateDdMmYyyy(expiredAt);
    if (issuedAt) {
      return `Từ ${formatDateDdMmYyyy(issuedAt)} đến ${end}`;
    }
    return `Đến ${end}`;
  }

  if (expiryMode === "vendor_api" && vendorStatus === "initialized") {
    if (defaultDurationMonths) {
      return `${defaultDurationMonths} tháng kể từ ngày kích hoạt (Chờ kích hoạt)`;
    }
    return "Chờ kích hoạt lần đầu trên hệ thống hãng";
  }

  return "Vĩnh viễn";
}

export function getExpiryModeLegalNote(expiryMode: ExpiryMode | null | undefined): string {
  if (expiryMode === "fixed_months") {
    return "Thời hạn thuê bao tính liên tục từ ngày phát hành bản quyền trên hệ thống hãng, không phụ thuộc thời điểm cài đặt thực tế.";
  }
  if (expiryMode === "vendor_api") {
    return "Khi kỹ sư kích hoạt phần mềm lần đầu, hệ thống hãng sẽ tự động xác lập trạng thái và mốc thời hạn cụ thể (nếu áp dụng).";
  }
  return "Bản quyền vĩnh viễn; sau ngày hết hạn bảo trì và cập nhật, phần mềm vẫn sử dụng bình thường ở phiên bản hiện tại.";
}

import { buildCsvDocument } from "@/lib/csv-utils";
import {
  USAGE_STATUS_LABELS,
  VENDOR_STATUS_LABELS,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";

export const PORTAL_STATUS_BADGE: Record<LicenseVendorStatus, string> = {
  initialized: "bg-sky-50 text-sky-700",
  activated: "bg-emerald-50 text-emerald-700",
  expiring_soon: "bg-amber-50 text-amber-700",
  expired: "bg-rose-50 text-rose-700",
  revoked: "bg-slate-100 text-slate-500",
};

export function formatPortalDate(iso: string | null): string {
  if (!iso) return "Vĩnh viễn";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Exports filtered CIC keys to Excel-friendly UTF-8 BOM CSV with Formula Injection
 * protection (`escapeCsvCell`). The exported file can be edited in Excel and re-imported
 * directly via "Nhập Excel phân bổ máy" (`BR-4.2.3`).
 */
export function downloadPortalCicKeysCsv(
  items: PortalCicKeyItem[],
  companyName: string,
): void {
  const headers = [
    "Mã Key",
    "Phần mềm (Chỉ đọc)",
    "Hợp đồng (Chỉ đọc)",
    "Hạn sử dụng (Chỉ đọc)",
    "Trạng thái bản quyền (Chỉ đọc)",
    "Trạng thái máy",
    "Tên máy PC",
    "Địa chỉ MAC",
    "Người dùng",
    "Email người dùng",
    "SĐT người dùng",
    "Phòng ban",
    "Ghi chú",
  ];

  const rows = items.map((item) => [
    item.keyCode,
    item.productName,
    item.contractCode ?? "Cấp lẻ",
    formatPortalDate(item.expiredAt),
    VENDOR_STATUS_LABELS[item.effectiveStatus],
    USAGE_STATUS_LABELS[item.usageStatus],
    item.pcName ?? "",
    item.macAddress ?? "",
    item.endUserName ?? "",
    item.endUserEmail ?? "",
    item.endUserPhone ?? "",
    item.department ?? "",
    item.customerNote ?? "",
  ]);

  const csv = buildCsvDocument(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const safeSlug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ban-quyen-cic-${safeSlug || "don-vi"}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

import {
  USAGE_STATUS_LABELS,
  VENDOR_STATUS_LABELS,
  type LicenseKeyListItem,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { Customer } from "@/features/customers/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import type { PortalAccountListItem } from "@/features/customer-contacts/schema";

export interface RelatedCustomerKeysData {
  inStockPool?: KeyPoolListItem[];
  contracts?: ContractListItem[];
  customers?: Customer[];
  portalAccounts?: PortalAccountListItem[];
}

export async function fetchCustomerKeysRelatedData(): Promise<RelatedCustomerKeysData> {
  const result: RelatedCustomerKeysData = {};
  try {
    const [poolRes, contractsRes, customersRes, portalRes] = await Promise.all([
      fetch("/api/admin/key-pool?status=in_stock"),
      fetch("/api/admin/contracts"),
      fetch("/api/admin/customers"),
      fetch("/api/admin/portal-accounts"),
    ]);
    if (poolRes.ok) {
      const json = (await poolRes.json()) as { data?: KeyPoolListItem[] };
      if (json.data) result.inStockPool = json.data;
    }
    if (contractsRes.ok) {
      const json = (await contractsRes.json()) as { data?: ContractListItem[] };
      if (json.data) result.contracts = json.data;
    }
    if (customersRes.ok) {
      const json = (await customersRes.json()) as { data?: Customer[] };
      if (json.data) result.customers = json.data;
    }
    if (portalRes.ok) {
      const json = (await portalRes.json()) as { data?: PortalAccountListItem[] };
      if (json.data) result.portalAccounts = json.data;
    }
  } catch {
    // Non-blocking background sync
  }
  return result;
}

export const VENDOR_BADGE_CLASS: Record<LicenseVendorStatus, string> = {
  initialized: "bg-sky-50 text-sky-700",
  activated: "bg-emerald-50 text-emerald-700",
  expiring_soon: "bg-amber-50 text-amber-700",
  expired: "bg-rose-50 text-rose-700",
  revoked: "bg-slate-100 text-slate-500",
};

export function formatKeyDate(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function computeClampedExpiryDateOnly(
  issuedDateOnly: string,
  months: number,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(issuedDateOnly);
  if (!match) return "";
  const y = Number(match[1]);
  const mIdx = Number(match[2]) - 1;
  const d = Number(match[3]);
  const total = y * 12 + mIdx + months;
  const ty = Math.floor(total / 12);
  const tmIdx = ((total % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(ty, tmIdx + 1, 0)).getUTCDate();
  const clamped = Math.min(d, maxDay);
  return `${ty}-${String(tmIdx + 1).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function downloadCustomerKeysCsv(rows: LicenseKeyListItem[]): void {
  const headers = [
    "Mã License Key",
    "Sản phẩm",
    "Phiên bản",
    "Khách hàng",
    "Mã số thuế",
    "Số Hợp đồng",
    "Trạng thái bản quyền",
    "Ngày bàn giao",
    "Ngày hết hạn",
    "Trạng thái máy",
    "Tên máy PC",
    "Địa chỉ MAC",
    "Người dùng cuối",
    "Phòng ban",
    "Ghi chú nội bộ",
  ];
  const body = rows.map((row) => [
    row.key.keyCode,
    row.productName,
    row.key.version ?? "",
    row.companyName,
    row.taxCode,
    row.contractCode ?? "Cấp lẻ / Demo",
    VENDOR_STATUS_LABELS[row.key.vendorStatus],
    formatKeyDate(row.key.issuedAt),
    row.key.expiredAt ? formatKeyDate(row.key.expiredAt) : "Vĩnh viễn",
    USAGE_STATUS_LABELS[row.key.usageStatus],
    row.key.pcName ?? "",
    row.key.macAddress ?? "",
    row.key.endUserName ?? "",
    row.key.department ?? "",
    row.key.adminNote ?? "",
  ]);
  const csv =
    "\uFEFF" +
    [headers, ...body].map((r) => r.map(escapeCsvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cic-key-khach-hang-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

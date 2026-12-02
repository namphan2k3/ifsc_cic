import type {
  SupportRequestStatus,
  SupportRequestType,
} from "@/features/support-requests/schema";

export const SUPPORT_STATUS_BADGE: Record<SupportRequestStatus, string> = {
  open: "bg-amber-50 text-amber-700",
  processing: "bg-sky-50 text-sky-700",
  resolved: "bg-emerald-50 text-emerald-700",
  closed: "bg-slate-100 text-slate-600",
};

export const SUPPORT_TYPE_SHORT: Record<SupportRequestType, string> = {
  deactivate_transfer: "Đổi máy / Hủy kích hoạt",
  activation_error: "Lỗi kích hoạt",
  renewal_quote: "Báo giá gia hạn",
  other: "Hỗ trợ khác",
};

export function formatSupportDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
}

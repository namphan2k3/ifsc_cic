"use client";

import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  SUPPORT_STATUS_BADGE,
  SUPPORT_TYPE_SHORT,
} from "@/components/support/support-ui-helpers";
import { SUPPORT_REQUEST_STATUS_LABELS } from "@/features/support-requests/schema";
import type {
  DashboardAutomationSummary,
  DashboardExpiringKeyRow,
  DashboardOpenTicketRow,
} from "@/features/admin-dashboard/schema";

interface AdminDashboardActionTablesProps {
  expiringKeys: DashboardExpiringKeyRow[];
  openTickets: DashboardOpenTicketRow[];
  automation: DashboardAutomationSummary;
}

function formatDateDdMmYyyy(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDateTimeShort(iso: string | null): string {
  if (!iso) return "Chưa có lượt quét";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatDaysRemainingBadge(days: number): { label: string; className: string } {
  if (days < 0) {
    return {
      label: `Quá hạn ${Math.abs(days)} ngày`,
      className: "bg-rose-50 text-rose-700",
    };
  }
  if (days === 0) {
    return {
      label: "Hết hạn hôm nay",
      className: "bg-rose-50 text-rose-700",
    };
  }
  return {
    label: `Còn ${days} ngày`,
    className: "bg-amber-50 text-amber-700",
  };
}

export function AdminDashboardActionTables({
  expiringKeys,
  openTickets,
  automation,
}: AdminDashboardActionTablesProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Top 10 Expiring / Recently Expired Keys */}
      <section
        className="cic-surface-card space-y-4 lg:col-span-7"
        data-testid="dashboard-expiring-keys"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-[15px] font-bold text-slate-900">
            <span>Key sắp hết hạn & cần tái ký ngay</span>
            <InfoTooltip content="Hiển thị tối đa 10 Key CIC sắp hết hạn (<= 30 ngày) hoặc vừa quá hạn trong phạm vi phụ trách. Bấm vào dòng hoặc nút mở để đi thẳng tới màn hình quản lý Key." />
          </h2>
          <Link
            href="/admin/customer-keys?status=expiring_soon"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
          >
            <span>Xem toàn bộ</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {expiringKeys.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 py-10 text-center">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" strokeWidth={1.75} />
            <p className="text-xs font-medium text-slate-600">
              Không có Key nào sắp hết hạn hoặc quá hạn trong phạm vi phụ trách.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
              <table className="cic-grid-table">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th text-left text-slate-500">
                      Key & Phần mềm
                    </th>
                    <th className="cic-grid-th text-left text-slate-500">
                      Khách hàng & Sale
                    </th>
                    <th className="cic-grid-th w-36 text-left text-slate-500">
                      Thời hạn
                    </th>
                    <th className="cic-grid-th w-20 text-right text-slate-500">
                      Mở
                    </th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body">
                  {expiringKeys.map((row) => {
                    const badge = formatDaysRemainingBadge(row.daysRemaining);
                    return (
                      <tr key={row.id}>
                        <td className="cic-grid-cell">
                          <div className="cic-grid-code font-semibold text-slate-900">
                            {row.keyCode}
                          </div>
                          <div className="cic-grid-sub text-slate-500">
                            {row.productName}
                          </div>
                        </td>
                        <td className="cic-grid-cell">
                          <div className="cic-grid-strong text-slate-900">
                            {row.shortName ?? row.companyName}
                          </div>
                          <div className="cic-grid-sub text-slate-400">
                            {row.saleOwnerName ?? "Chưa gán Sale"}
                          </div>
                        </td>
                        <td className="cic-grid-cell">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                            {formatDateDdMmYyyy(row.expiredAt)}
                          </div>
                        </td>
                        <td className="cic-grid-cell text-right">
                          <Link
                            href={`/admin/customer-keys?search=${encodeURIComponent(row.keyCode)}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-brand-300 hover:text-brand-600"
                            title="Mở chi tiết Key"
                          >
                            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-2.5 md:hidden">
              {expiringKeys.map((row) => {
                const badge = formatDaysRemainingBadge(row.daysRemaining);
                return (
                  <Link
                    key={row.id}
                    href={`/admin/customer-keys?search=${encodeURIComponent(row.keyCode)}`}
                    className="block rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 transition-colors hover:border-brand-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-slate-900">
                          {row.keyCode}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {row.productName}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11.5px] text-slate-500">
                      <span className="truncate">{row.shortName ?? row.companyName}</span>
                      <span className="shrink-0 tabular-nums">
                        {formatDateDdMmYyyy(row.expiredAt)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Right: Open Support Tickets + Automation Health Strip */}
      <section
        className="cic-surface-card flex flex-col justify-between space-y-4 lg:col-span-5"
        data-testid="dashboard-open-tickets"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-[15px] font-bold text-slate-900">
              <span>Yêu cầu Hỗ trợ đang chờ</span>
              <InfoTooltip content="Hiển thị tối đa 5 yêu cầu Đổi máy, Lỗi cài đặt hoặc Báo giá gia hạn đang ở trạng thái Mới / Đang xử lý từ Cổng Khách hàng." />
            </h2>
            <Link
              href="/admin/support-requests?status=open"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              <span>Xử lý ngay</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {openTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 py-8 text-center">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" strokeWidth={1.75} />
              <p className="text-xs font-medium text-slate-600">
                Hiện không có yêu cầu hỗ trợ nào chờ xử lý.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
              {openTickets.map((ticket) => (
                <Link
                  key={ticket.id}
                  href={`/admin/support-requests?status=${ticket.status}`}
                  className="block px-3.5 py-3 transition-colors hover:bg-slate-50/80"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 tabular-nums">
                          {ticket.ticketCode}
                        </span>
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-[11.5px] font-medium text-slate-600">
                          {SUPPORT_TYPE_SHORT[ticket.requestType]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12.5px] font-medium text-slate-800">
                        {ticket.subject}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="truncate">
                          {ticket.shortName ?? ticket.companyName}
                        </span>
                        {ticket.keyCode ? (
                          <span className="truncate text-slate-500">
                            · {ticket.keyCode}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${SUPPORT_STATUS_BADGE[ticket.status]}`}
                    >
                      {SUPPORT_REQUEST_STATUS_LABELS[ticket.status]}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Automation & Monitoring Health Strip */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Tình trạng Vận hành Tự động</span>
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Sẵn sàng
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-start gap-2 text-xs">
              <RefreshCw
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                strokeWidth={1.75}
              />
              <div className="min-w-0">
                <div className="font-medium text-slate-700">
                  {automation.vendorApiEnabled
                    ? `Đồng bộ OpenAPI (${automation.vendorApiKeysCount} key)`
                    : "Tính hạn nội bộ (OpenAPI hãng: Tắt)"}
                </div>
                <div className="truncate text-[11px] text-slate-400 tabular-nums">
                  {formatDateTimeShort(automation.lastVendorCheckAt)}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs">
              <BellRing
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                strokeWidth={1.75}
              />
              <div className="min-w-0">
                <div className="font-medium text-slate-700">
                  Mốc nhắc hạn ({automation.alertMilestonesDays.map((d) => (d > 0 ? `+${d}d` : `${d}d`)).join(", ")})
                </div>
                <div className="truncate text-[11px] tabular-nums">
                  {automation.failedEmailsCount > 0 ? (
                    <Link
                      href="/admin/email-logs?status=failed"
                      className="font-semibold text-rose-600 hover:underline"
                    >
                      {automation.failedEmailsCount} email lỗi cần Resend →
                    </Link>
                  ) : (
                    <Link
                      href="/admin/email-logs"
                      className="text-slate-400 hover:text-brand-600"
                    >
                      0 email lỗi · Xem lịch sử →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

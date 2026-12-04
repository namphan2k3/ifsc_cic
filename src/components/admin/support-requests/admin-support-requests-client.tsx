"use client";

import * as React from "react";
import { Eye, Search, Wrench } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  SUPPORT_REQUEST_STATUS_LABELS,
  type SupportRequestListItem,
  type SupportRequestStatus,
  type SupportRequestType,
} from "@/features/support-requests/schema";
import {
  formatSupportDateTime,
  SUPPORT_STATUS_BADGE,
  SUPPORT_TYPE_SHORT,
} from "@/components/support/support-ui-helpers";
import { AdminSupportHandleDrawer } from "./admin-support-handle-drawer";

interface AdminSupportRequestsClientProps {
  initialItems: SupportRequestListItem[];
  initialStatusFilter?: SupportRequestStatus | "all";
}

export function AdminSupportRequestsClient({
  initialItems,
  initialStatusFilter = "all",
}: AdminSupportRequestsClientProps) {
  const [items, setItems] = React.useState<SupportRequestListItem[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    SupportRequestStatus | "all"
  >(initialStatusFilter);
  const [typeFilter, setTypeFilter] = React.useState<SupportRequestType | "all">(
    "all",
  );
  const [activeTarget, setActiveTarget] =
    React.useState<SupportRequestListItem | null>(null);

  const counts = React.useMemo(() => {
    let open = 0;
    let processing = 0;
    let resolved = 0;
    for (const item of items) {
      if (item.ticket.status === "open") open += 1;
      else if (item.ticket.status === "processing") processing += 1;
      else if (item.ticket.status === "resolved") resolved += 1;
    }
    return { open, processing, resolved, total: items.length };
  }, [items]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.ticket.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "all" && item.ticket.requestType !== typeFilter) {
        return false;
      }
      if (q) {
        const hit =
          item.ticket.ticketCode.toLowerCase().includes(q) ||
          item.ticket.subject.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          item.taxCode.toLowerCase().includes(q) ||
          (item.keyCode?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, search, statusFilter, typeFilter]);

  const pagination = usePagination(filtered, { defaultPageSize: 20 });

  function handleUpdated(updated: SupportRequestListItem) {
    setItems((prev) =>
      prev.map((row) => (row.ticket.id === updated.ticket.id ? updated : row)),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Yêu cầu Hỗ trợ từ Khách hàng</span>
          <InfoTooltip content="Tiếp nhận và phản hồi 2 chiều các yêu cầu Đổi máy / Hủy kích hoạt, Lỗi cài đặt và Báo giá gia hạn từ Cổng Khách hàng theo đúng quyền xử lý và phạm vi phụ trách." />
        </h1>
      </div>

      {/* 4 Compact Clickable KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
        <button
          type="button"
          onClick={() => setStatusFilter("open")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "open"
              ? "border-brand-400 ring-2 ring-brand-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Mới tiếp nhận</div>
          <div className="mt-1 text-[22px] font-bold text-amber-600">{counts.open}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("processing")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "processing"
              ? "border-brand-400 ring-2 ring-brand-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Đang xử lý</div>
          <div className="mt-1 text-[22px] font-bold text-sky-600">
            {counts.processing}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("resolved")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "resolved"
              ? "border-brand-400 ring-2 ring-brand-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Đã xử lý</div>
          <div className="mt-1 text-[22px] font-bold text-emerald-600">
            {counts.resolved}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "all"
              ? "border-brand-400 ring-2 ring-brand-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Tổng yêu cầu</div>
          <div className="mt-1 text-[22px] font-bold text-slate-900">{counts.total}</div>
        </button>
      </div>

      {/* Filter Bar + Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 p-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã YC-..., tiêu đề, tên khách hàng, MST, mã Key..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo phân loại yêu cầu"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as SupportRequestType | "all")
            }
            className="input-cic w-full sm:w-48"
          >
            <option value="all">Mọi phân loại</option>
            <option value="deactivate_transfer">Đổi máy / Hủy kích hoạt</option>
            <option value="activation_error">Lỗi kích hoạt / Cài đặt</option>
            <option value="renewal_quote">Báo giá gia hạn / Mua thêm</option>
            <option value="other">Yêu cầu hỗ trợ khác</option>
          </select>
          <select
            aria-label="Lọc theo trạng thái xử lý"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as SupportRequestStatus | "all")
            }
            className="input-cic w-full sm:w-44"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="open">Mới tiếp nhận</option>
            <option value="processing">Đang xử lý</option>
            <option value="resolved">Đã xử lý</option>
            <option value="closed">Đã đóng</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-slate-500">
            Không có yêu cầu hỗ trợ nào trong phạm vi hiển thị hiện tại.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th w-[132px]">Mã yêu cầu</th>
                    <th className="cic-grid-th">Khách hàng &amp; Người gửi</th>
                    <th className="cic-grid-th">Nội dung &amp; Mã Key</th>
                    <th className="cic-grid-th w-[130px]">Trạng thái</th>
                    <th className="cic-grid-th w-[145px]">Thời điểm</th>
                    <th className="cic-grid-th w-[108px] text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {pagination.pageItems.map((item) => (
                    <tr key={item.ticket.id} className="hover:bg-slate-50/70">
                      <td className="cic-grid-cell">
                        <div className="font-semibold text-slate-900">
                          {item.ticket.ticketCode}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {SUPPORT_TYPE_SHORT[item.ticket.requestType]}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="font-semibold text-slate-900">
                          {item.companyName}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">
                          MST: {item.taxCode}
                          {item.contactName ? ` · ${item.contactName}` : ""}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="font-medium text-slate-900">
                          {item.ticket.subject}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">
                          {item.keyCode
                            ? `${item.keyCode} · ${item.productName ?? ""}`
                            : "Không gắn Key cụ thể"}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${SUPPORT_STATUS_BADGE[item.ticket.status]}`}
                        >
                          {SUPPORT_REQUEST_STATUS_LABELS[item.ticket.status]}
                        </span>
                        {item.ticket.handledBy ? (
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {item.ticket.handledBy}
                          </div>
                        ) : null}
                      </td>
                      <td className="cic-grid-cell text-[12px] text-slate-500">
                        {formatSupportDateTime(item.ticket.createdAt)}
                      </td>
                      <td className="cic-grid-cell text-right">
                        <button
                          type="button"
                          onClick={() => setActiveTarget(item)}
                          className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-2.5 text-[12px]"
                        >
                          {item.canHandle ? (
                            <>
                              <Wrench className="h-3.5 w-3.5 text-brand-600" />
                              <span>Xử lý</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5 text-slate-500" />
                              <span>Xem</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {pagination.pageItems.map((item) => (
                <div key={item.ticket.id} className="space-y-2 p-3.5 tabular-nums">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-brand-700">
                        {item.ticket.ticketCode} ·{" "}
                        {SUPPORT_TYPE_SHORT[item.ticket.requestType]}
                      </div>
                      <div className="mt-0.5 text-[13.5px] font-semibold text-slate-900">
                        {item.ticket.subject}
                      </div>
                      <div className="text-[12px] text-slate-600">
                        {item.companyName}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${SUPPORT_STATUS_BADGE[item.ticket.status]}`}
                    >
                      {SUPPORT_REQUEST_STATUS_LABELS[item.ticket.status]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11.5px] text-slate-400">
                      {formatSupportDateTime(item.ticket.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTarget(item)}
                      className="btn-secondary-cic h-8 px-3 text-[12px]"
                    >
                      {item.canHandle ? "Xử lý" : "Xem"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <CicPagination {...pagination.controlsProps} itemLabel="yêu cầu hỗ trợ" />
          </>
        )}
      </div>

      <AdminSupportHandleDrawer
        open={Boolean(activeTarget)}
        onOpenChange={(v) => {
          if (!v) setActiveTarget(null);
        }}
        target={activeTarget}
        onUpdated={handleUpdated}
      />
    </div>
  );
}

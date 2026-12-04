"use client";

import * as React from "react";
import { Eye, Plus, Search } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  SUPPORT_REQUEST_STATUS_LABELS,
  type PortalSelectableKeyOption,
  type SupportRequestListItem,
  type SupportRequestStatus,
  type SupportRequestType,
} from "@/features/support-requests/schema";
import {
  formatSupportDateTime,
  SUPPORT_STATUS_BADGE,
  SUPPORT_TYPE_SHORT,
} from "@/components/support/support-ui-helpers";
import { CreateSupportDrawer } from "./create-support-drawer";
import { PortalSupportDetailDrawer } from "./portal-support-detail-drawer";

interface PortalSupportClientProps {
  customerId: string;
  initialTickets: SupportRequestListItem[];
  selectableKeys: PortalSelectableKeyOption[];
  initialOpenNew?: boolean;
  initialDefaultType?: SupportRequestType;
  initialDefaultKeyId?: string | null;
}

export function PortalSupportClient({
  customerId,
  initialTickets,
  selectableKeys,
  initialOpenNew = false,
  initialDefaultType = "deactivate_transfer",
  initialDefaultKeyId = null,
}: PortalSupportClientProps) {
  const [tickets, setTickets] =
    React.useState<SupportRequestListItem[]>(initialTickets);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    SupportRequestStatus | "all"
  >("all");
  const [createOpen, setCreateOpen] = React.useState(initialOpenNew);
  const [detailTarget, setDetailTarget] =
    React.useState<SupportRequestListItem | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((item) => {
      if (statusFilter !== "all" && item.ticket.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hit =
          item.ticket.ticketCode.toLowerCase().includes(q) ||
          item.ticket.subject.toLowerCase().includes(q) ||
          (item.keyCode?.toLowerCase().includes(q) ?? false) ||
          (item.productName?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [tickets, search, statusFilter]);

  const pagination = usePagination(filtered, { defaultPageSize: 20 });

  function handleCreated(created: SupportRequestListItem) {
    setTickets((prev) => [created, ...prev]);
  }

  function handleUpdated(updated: SupportRequestListItem) {
    setTickets((prev) =>
      prev.map((item) => (item.ticket.id === updated.ticket.id ? updated : item)),
    );
    setDetailTarget(updated);
  }

  function handleOpenExistingById(ticketId: string) {
    const found = tickets.find((t) => t.ticket.id === ticketId) ?? null;
    if (found) {
      setTimeout(() => setDetailTarget(found), 160);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Yêu cầu hỗ trợ kỹ thuật</span>
          <InfoTooltip content="Gửi yêu cầu đổi máy / hủy kích hoạt máy cũ, báo lỗi cài đặt hoặc nhận báo giá gia hạn trực tiếp tới bộ phận kỹ thuật và kinh doanh CIC." />
        </h1>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn-primary-cic inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Gửi yêu cầu mới</span>
        </button>
      </div>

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
              placeholder="Tìm mã yêu cầu (YC-...), tiêu đề, mã Key..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo trạng thái yêu cầu"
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
            Chưa có yêu cầu hỗ trợ nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th w-[135px]">Mã yêu cầu</th>
                    <th className="cic-grid-th">Tiêu đề &amp; Phân loại</th>
                    <th className="cic-grid-th">Bản quyền liên quan</th>
                    <th className="cic-grid-th w-[130px]">Trạng thái</th>
                    <th className="cic-grid-th w-[150px]">Cập nhật</th>
                    <th className="cic-grid-th w-[96px] text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {pagination.pageItems.map((item) => (
                    <tr key={item.ticket.id} className="hover:bg-slate-50/70">
                      <td className="cic-grid-cell font-semibold text-slate-900">
                        {item.ticket.ticketCode}
                      </td>
                      <td className="cic-grid-cell">
                        <div className="font-semibold text-slate-900">
                          {item.ticket.subject}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">
                          {SUPPORT_TYPE_SHORT[item.ticket.requestType]}
                          {item.ticket.adminReply ? " · Đã có phản hồi CIC" : ""}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        {item.keyCode ? (
                          <div>
                            <div className="text-[12.5px] font-medium text-slate-800">
                              {item.keyCode}
                            </div>
                            <div className="text-[11.5px] text-slate-500">
                              {item.productName}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[12px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="cic-grid-cell">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${SUPPORT_STATUS_BADGE[item.ticket.status]}`}
                        >
                          {SUPPORT_REQUEST_STATUS_LABELS[item.ticket.status]}
                        </span>
                      </td>
                      <td className="cic-grid-cell text-[12px] text-slate-500">
                        {formatSupportDateTime(item.ticket.updatedAt)}
                      </td>
                      <td className="cic-grid-cell text-right">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(item)}
                          className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-2.5 text-[12px]"
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          <span>Xem</span>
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
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${SUPPORT_STATUS_BADGE[item.ticket.status]}`}
                    >
                      {SUPPORT_REQUEST_STATUS_LABELS[item.ticket.status]}
                    </span>
                  </div>
                  {item.keyCode ? (
                    <div className="text-[12px] text-slate-600">
                      Key: {item.keyCode} ({item.productName})
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11.5px] text-slate-400">
                      {formatSupportDateTime(item.ticket.updatedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailTarget(item)}
                      className="btn-secondary-cic h-8 px-3 text-[12px]"
                    >
                      Xem chi tiết
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <CicPagination {...pagination.controlsProps} itemLabel="yêu cầu hỗ trợ" />
          </>
        )}
      </div>

      <CreateSupportDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        customerId={customerId}
        selectableKeys={selectableKeys}
        defaultType={initialDefaultType}
        defaultKeyId={initialDefaultKeyId}
        onCreated={handleCreated}
        onOpenExistingTicket={handleOpenExistingById}
      />

      <PortalSupportDetailDrawer
        open={Boolean(detailTarget)}
        onOpenChange={(v) => {
          if (!v) setDetailTarget(null);
        }}
        customerId={customerId}
        target={detailTarget}
        onUpdated={handleUpdated}
      />
    </div>
  );
}

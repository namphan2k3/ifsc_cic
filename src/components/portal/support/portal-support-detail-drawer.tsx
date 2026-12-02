"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import {
  SUPPORT_REQUEST_STATUS_LABELS,
  SUPPORT_REQUEST_TYPE_LABELS,
  type SupportRequestListItem,
} from "@/features/support-requests/schema";
import {
  formatSupportDateTime,
  SUPPORT_STATUS_BADGE,
} from "@/components/support/support-ui-helpers";

interface PortalSupportDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  target: SupportRequestListItem | null;
  onUpdated: (item: SupportRequestListItem) => void;
}

export function PortalSupportDetailDrawer({
  open,
  onOpenChange,
  customerId,
  target,
  onUpdated,
}: PortalSupportDetailDrawerProps) {
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false);
  const [closing, setClosing] = React.useState(false);

  if (!target) return null;
  const { ticket } = target;
  const canClose = ticket.status === "open" || ticket.status === "resolved";

  async function handleConfirmClose() {
    setClosing(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/support/${ticket.id}/close`,
        customerId,
        { method: "POST" },
      );
      const json = (await res.json()) as {
        data?: SupportRequestListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể đóng yêu cầu.");
        }
        return;
      }
      onUpdated(json.data);
      toast.success(`Đã đóng yêu cầu ${ticket.ticketCode}.`);
      setConfirmCloseOpen(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi đóng yêu cầu.");
    } finally {
      setClosing(false);
    }
  }

  return (
    <>
      <SlideOverPanel
        open={open}
        onOpenChange={onOpenChange}
        title={`Chi tiết Yêu cầu ${ticket.ticketCode}`}
        size="lg"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {canClose ? (
              <button
                type="button"
                onClick={() => setConfirmCloseOpen(true)}
                className="btn-secondary-cic inline-flex items-center gap-1.5 text-rose-600 hover:bg-rose-50"
              >
                <XCircle className="h-4 w-4" strokeWidth={1.75} />
                <span>
                  {ticket.status === "open" ? "Hủy / Đóng yêu cầu" : "Xác nhận đóng"}
                </span>
              </button>
            ) : (
              <div />
            )}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng cửa sổ
            </button>
          </div>
        }
      >
        <div className="space-y-4 tabular-nums">
          <section className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11.5px] font-semibold text-slate-500">
                  {SUPPORT_REQUEST_TYPE_LABELS[ticket.requestType]}
                </div>
                <div className="mt-0.5 text-[15px] font-bold text-slate-900">
                  {ticket.subject}
                </div>
              </div>
              <span
                className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${SUPPORT_STATUS_BADGE[ticket.status]}`}
              >
                {SUPPORT_REQUEST_STATUS_LABELS[ticket.status]}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3 text-[12px]">
              <div>
                <div className="text-slate-400">Thời điểm gửi</div>
                <div className="font-semibold text-slate-800">
                  {formatSupportDateTime(ticket.createdAt)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Bản quyền liên quan</div>
                <div className="font-semibold text-slate-800">
                  {target.keyCode
                    ? `${target.keyCode} (${target.productName ?? ""})`
                    : "Không gắn Key cụ thể"}
                </div>
              </div>
            </div>
          </section>

          {ticket.oldPcInfo || ticket.newPcInfo ? (
            <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-[12.5px] sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Máy tính cũ
                </div>
                <div className="mt-1 font-medium text-slate-800">
                  {ticket.oldPcInfo ?? "—"}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Máy tính mới / Lý do
                </div>
                <div className="mt-1 font-medium text-slate-800">
                  {ticket.newPcInfo ?? "—"}
                </div>
              </div>
            </section>
          ) : null}

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Nội dung yêu cầu của đơn vị
            </div>
            <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-700">
              {ticket.description}
            </p>
          </section>

          <section
            className={`rounded-xl border p-4 ${
              ticket.adminReply
                ? "border-emerald-200 bg-emerald-50/50"
                : "border-slate-200 bg-slate-50/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {ticket.adminReply ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : null}
                <span>Phản hồi từ Đội ngũ Hỗ trợ CIC</span>
              </span>
              {ticket.handledBy ? (
                <span className="text-[11.5px] text-slate-500">
                  Phụ trách: <strong className="text-slate-700">{ticket.handledBy}</strong>
                </span>
              ) : null}
            </div>
            {ticket.adminReply ? (
              <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800">
                {ticket.adminReply}
              </p>
            ) : (
              <p className="mt-2 text-[12.5px] text-slate-500">
                CIC đã ghi nhận yêu cầu và sẽ phản hồi trong thời gian sớm nhất.
              </p>
            )}
            {ticket.resolvedAt ? (
              <div className="mt-2 text-[11.5px] text-emerald-700">
                Hoàn tất xử lý lúc: {formatSupportDateTime(ticket.resolvedAt)}
              </div>
            ) : null}
          </section>
        </div>
      </SlideOverPanel>

      <ConfirmDialog
        open={confirmCloseOpen}
        onOpenChange={setConfirmCloseOpen}
        title={`Đóng yêu cầu ${ticket.ticketCode}`}
        description="Xác nhận đóng yêu cầu hỗ trợ này? Sau khi đóng, bạn có thể tạo yêu cầu mới khác cho cùng mã bản quyền nếu phát sinh nhu cầu về sau."
        confirmLabel="Xác nhận đóng"
        variant="brand"
        loading={closing}
        onConfirm={() => void handleConfirmClose()}
      />
    </>
  );
}

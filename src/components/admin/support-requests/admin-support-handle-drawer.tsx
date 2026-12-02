"use client";

import * as React from "react";
import { Loader2, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  USAGE_STATUS_LABELS,
  type AdminSupportKeySyncAction,
} from "@/features/license-keys/schema";
import {
  SUPPORT_REQUEST_STATUS_LABELS,
  SUPPORT_REQUEST_TYPE_LABELS,
  type SupportRequestListItem,
  type SupportRequestStatus,
} from "@/features/support-requests/schema";
import {
  formatSupportDateTime,
  SUPPORT_STATUS_BADGE,
} from "@/components/support/support-ui-helpers";

interface AdminSupportHandleDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: SupportRequestListItem | null;
  onUpdated: (item: SupportRequestListItem) => void;
}

export function AdminSupportHandleDrawer({
  open,
  onOpenChange,
  target,
  onUpdated,
}: AdminSupportHandleDrawerProps) {
  const [status, setStatus] = React.useState<SupportRequestStatus>("open");
  const [adminReply, setAdminReply] = React.useState("");
  const [keySyncAction, setKeySyncAction] =
    React.useState<AdminSupportKeySyncAction>("keep");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!target) return;
    setStatus(target.ticket.status);
    setAdminReply(target.ticket.adminReply ?? "");
    setKeySyncAction("keep");
  }, [target]);

  if (!target) return null;
  const { ticket } = target;
  const showKeySync =
    target.canHandle &&
    ticket.requestType === "deactivate_transfer" &&
    Boolean(ticket.licenseKeyId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target || !target.canHandle || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/support-requests/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminReply: adminReply.trim() || null,
          keySyncAction: showKeySync ? keySyncAction : "keep",
        }),
      });
      const json = (await res.json()) as {
        data?: SupportRequestListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể cập nhật yêu cầu hỗ trợ.");
        return;
      }
      onUpdated(json.data);
      toast.success(`Đã cập nhật yêu cầu ${ticket.ticketCode}.`);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi xử lý yêu cầu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      title={`Xử lý Yêu cầu ${ticket.ticketCode}`}
      size="lg"
      footer={
        target.canHandle ? (
          <div className="flex w-full items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={saving}
              className="btn-secondary-cic"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="admin-support-handle-form"
              disabled={saving}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>Lưu phản hồi &amp; Cập nhật</span>
            </button>
          </div>
        ) : (
          <div className="flex w-full justify-end">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
          </div>
        )
      }
    >
      <div className="space-y-4 tabular-nums">
        {/* Customer & Key Context */}
        <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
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

          <div className="grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-3 text-[12px] sm:grid-cols-2">
            <div>
              <div className="text-slate-400">Khách hàng</div>
              <div className="font-semibold text-slate-900">{target.companyName}</div>
              <div className="text-slate-500">
                MST: {target.taxCode}
                {target.saleOwnerName ? ` · Sale: ${target.saleOwnerName}` : ""}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Người gửi (Đầu mối IT)</div>
              <div className="font-semibold text-slate-900">
                {target.contactName ?? "—"}
              </div>
              <div className="text-slate-500">
                {[target.contactEmail, target.contactPhone].filter(Boolean).join(" · ") ||
                  "—"}
              </div>
            </div>
          </div>

          {target.keyCode ? (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-[12px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{target.keyCode}</span>
                  <span className="ml-2 text-slate-500">{target.productName}</span>
                </div>
                {target.keyUsageStatus ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    Trạng thái máy: {USAGE_STATUS_LABELS[target.keyUsageStatus]}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>

        {ticket.oldPcInfo || ticket.newPcInfo ? (
          <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-[12.5px] sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Thông tin máy tính cũ
              </div>
              <div className="mt-1 font-medium text-slate-800">
                {ticket.oldPcInfo ?? "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Máy mới / Nguyên nhân đổi máy
              </div>
              <div className="mt-1 font-medium text-slate-800">
                {ticket.newPcInfo ?? "—"}
              </div>
            </div>
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Mô tả chi tiết từ khách hàng</span>
            <span>{formatSupportDateTime(ticket.createdAt)}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-700">
            {ticket.description}
          </p>
        </section>

        {target.canHandle ? (
          <form
            id="admin-support-handle-form"
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="text-[13px] font-bold text-slate-900">
              Phản hồi &amp; Xử lý yêu cầu
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Trạng thái xử lý
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SupportRequestStatus)}
                className="input-cic"
              >
                <option value="open">Mới tiếp nhận</option>
                <option value="processing">Đang xử lý</option>
                <option value="resolved">Đã xử lý</option>
                <option value="closed">Đã đóng</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Nội dung phản hồi gửi khách hàng (hiển thị trên Portal)
              </label>
              <textarea
                rows={4}
                value={adminReply}
                onChange={(e) => setAdminReply(e.target.value)}
                placeholder="Nhập kết quả reset bản quyền trên cổng hãng, hướng dẫn khắc phục hoặc báo giá gia hạn..."
                className="input-cic min-h-[96px] py-2"
              />
            </div>

            {showKeySync ? (
              <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3.5">
                <div className="text-[12px] font-bold text-slate-900">
                  Đồng bộ 1 chạm trạng thái máy trên Key {target.keyCode}
                </div>
                <label className="flex cursor-pointer items-start gap-2 text-[12.5px] text-slate-700">
                  <input
                    type="radio"
                    name="keySyncAction"
                    value="keep"
                    checked={keySyncAction === "keep"}
                    onChange={() => setKeySyncAction("keep")}
                    className="mt-0.5 text-brand-600 focus:ring-brand-500"
                  />
                  <span>Giữ nguyên thông tin máy hiện tại trên Key</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[12.5px] text-slate-700">
                  <input
                    type="radio"
                    name="keySyncAction"
                    value="set_maintenance"
                    checked={keySyncAction === "set_maintenance"}
                    onChange={() => setKeySyncAction("set_maintenance")}
                    className="mt-0.5 text-brand-600 focus:ring-brand-500"
                  />
                  <span>Chuyển Key sang trạng thái Bảo trì / Đổi máy</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[12.5px] text-slate-700">
                  <input
                    type="radio"
                    name="keySyncAction"
                    value="clear_to_unused"
                    checked={keySyncAction === "clear_to_unused"}
                    onChange={() => setKeySyncAction("clear_to_unused")}
                    className="mt-0.5 text-brand-600 focus:ring-brand-500"
                  />
                  <span>
                    Xóa thông tin máy cũ về <strong>Chưa gán máy</strong> (để IT khách hàng gán máy mới hoặc tạo link tự khai báo ngay)
                  </span>
                </label>
              </div>
            ) : null}
          </form>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[12.5px] text-slate-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              Tài khoản của bạn đang có quyền <strong>Xem (Chỉ đọc)</strong> đối với nhóm yêu cầu này. Chỉ nhân sự có quyền xử lý tương ứng mới được phản hồi và đổi trạng thái.
            </div>
          </div>
        )}
      </div>
    </SlideOverPanel>
  );
}

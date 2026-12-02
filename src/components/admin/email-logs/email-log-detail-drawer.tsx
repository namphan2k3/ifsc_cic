"use client";

import * as React from "react";
import { AlertCircle, Loader2, Lock, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  EMAIL_LOG_STATUS_LABELS,
  EMAIL_TRIGGER_TYPE_LABELS,
  type EmailLogListItem,
} from "@/features/email-logs/schema";

interface EmailLogDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: EmailLogListItem | null;
  onResent: (updated: EmailLogListItem) => void;
}

function formatDateTimeVn(iso: string | null): string {
  if (!iso) return "—";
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

export function EmailLogDetailDrawer({
  open,
  onOpenChange,
  target,
  onResent,
}: EmailLogDetailDrawerProps) {
  const [resending, setResending] = React.useState(false);

  async function handleResend() {
    if (!target || !target.canResend || resending) return;
    setResending(true);
    try {
      const res = await fetch(`/api/admin/email-logs/${target.log.id}/resend`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: EmailLogListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi lại email này.");
        return;
      }
      onResent(json.data);
      if (json.data.log.status === "sent") {
        toast.success("Đã gửi lại email thành công.");
      } else {
        toast.error(json.data.log.errorMessage ?? "Gửi lại email thất bại.");
      }
    } catch {
      toast.error("Lỗi kết nối khi gửi lại email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={target ? target.log.subject : "Chi tiết Email"}
      description={
        target
          ? `${EMAIL_TRIGGER_TYPE_LABELS[target.log.triggerType]} · ${formatDateTimeVn(target.log.createdAt)}`
          : undefined
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          {target && target.log.triggerType === "portal_auth" ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
              <span>Email OTP / Đặt lại mật khẩu bị khóa Resend theo quy chuẩn bảo mật</span>
            </span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
            {target && target.canResend ? (
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={resending}
                className="btn-primary-cic"
                data-testid="drawer-resend-email-btn"
              >
                {resending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>Gửi lại (Resend)</span>
              </button>
            ) : null}
          </div>
        </div>
      }
    >
      {target ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5 tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Người nhận (To)</span>
              <span className="text-right font-semibold text-slate-900">
                {target.log.recipientTo}
              </span>
            </div>
            {target.log.recipientCc ? (
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">CC</span>
                <span className="text-right text-slate-700">
                  {target.log.recipientCc}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Trạng thái / Số lần thử lại</span>
              <span className="text-right font-semibold text-slate-800">
                {EMAIL_LOG_STATUS_LABELS[target.log.status]} · {target.log.retryCount} lần thử lại
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Thời điểm gửi thành công</span>
              <span className="text-right text-slate-700">
                {formatDateTimeVn(target.log.sentAt)}
              </span>
            </div>
            {target.companyName ? (
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Khách hàng</span>
                <span className="text-right text-slate-800">{target.companyName}</span>
              </div>
            ) : null}
          </div>

          {target.log.errorMessage ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{target.log.errorMessage}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Nội dung Email đã dựng (Sandbox cách ly script/CSS)
            </div>
            <iframe
              title="Xem nội dung email an toàn"
              sandbox=""
              srcDoc={target.log.bodyHtml}
              data-testid="email-log-sandbox-iframe"
              className="h-[440px] w-full rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      ) : null}
    </SlideOverPanel>
  );
}

"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type {
  DigestDryRunResult,
  DigestExecutionResult,
} from "@/features/email-logs/digest-engine";

interface AlertDryRunDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preview: DigestDryRunResult | null;
  loading: boolean;
  onExecuted: (result: DigestExecutionResult) => void;
}

export function AlertDryRunDrawer({
  open,
  onOpenChange,
  preview,
  loading,
  onExecuted,
}: AlertDryRunDrawerProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [executing, setExecuting] = React.useState(false);

  async function handleConfirmSend() {
    if (executing) return;
    setExecuting(true);
    try {
      const res = await fetch("/api/admin/alert-rules/execute", {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: DigestExecutionResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi lô email nhắc hạn.");
        return;
      }
      onExecuted(json.data);
      toast.success(
        `Đã hoàn tất gửi lô nhắc hạn: ${json.data.emailsSent}/${json.data.emailsAttempted} email thành công.`,
      );
      setConfirmOpen(false);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối khi kích hoạt gửi lô email.");
    } finally {
      setExecuting(false);
    }
  }

  const totalEmails =
    (preview?.customerEmailsCount ?? 0) + (preview?.saleEmailsCount ?? 0);

  return (
    <>
      <SlideOverPanel
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        title="Chạy thử Quét nhắc hạn hôm nay (Dry-Run)"
        description={
          preview
            ? `Ngày quét (giờ Việt Nam): ${preview.todayVietnam} · Chưa gửi email thật`
            : "Đang tính toán danh sách trúng mốc..."
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              Cửa sổ quét bù 3 ngày chống bỏ sót khi bảo trì
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="btn-secondary-cic"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={loading || totalEmails === 0 || executing}
                onClick={() => setConfirmOpen(true)}
                className="btn-primary-cic"
                data-testid="execute-dry-run-batch-btn"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Gửi ngay ({totalEmails} thư)</span>
              </button>
            </div>
          </div>
        }
      >
        {loading || !preview ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Đang quét các mốc cảnh báo...</span>
          </div>
        ) : (
          <div className="space-y-4" data-testid="dry-run-result-body">
            <div className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-semibold uppercase text-slate-400">
                  Key trúng mốc
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {preview.matchedKeysCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-semibold uppercase text-slate-400">
                  Email Khách hàng
                </div>
                <div className="mt-1 text-xl font-bold text-brand-600">
                  {preview.customerEmailsCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-semibold uppercase text-slate-400">
                  Email Báo cáo Sale
                </div>
                <div className="mt-1 text-xl font-bold text-indigo-600">
                  {preview.saleEmailsCount}
                </div>
              </div>
            </div>

            {preview.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 py-10 text-center">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" strokeWidth={1.75} />
                <p className="text-xs font-medium text-slate-600">
                  Không có bản quyền nào trúng mốc chưa gửi trong ngày {preview.todayVietnam}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {preview.items.map((item, idx) => (
                  <div
                    key={`${item.groupType}-${item.ruleId}-${item.recipientTo}-${idx}`}
                    className="space-y-1.5 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${
                            item.groupType === "customer"
                              ? "bg-brand-50 text-brand-700"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {item.groupType === "customer" ? "Khách hàng" : "Sale nội bộ"}
                        </span>
                        <span className="text-[13px] font-semibold text-slate-900">
                          {item.recipientLabel}
                        </span>
                      </div>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        {item.keysCount} Key · {item.offsetLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Người nhận: {item.recipientTo}</span>
                      {item.missingRecipient ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Thiếu email
                        </span>
                      ) : null}
                    </div>

                    <div className="text-[11.5px] text-slate-400">
                      Mã Key gom trong thư: {item.keyCodes.join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SlideOverPanel>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Kích hoạt gửi ngay ${totalEmails} email nhắc hạn?`}
        description="Hệ thống sẽ gửi các email Digest theo đúng cấu hình SMTP hiện tại (hoặc chuyển hướng nếu đang bật Test Redirect Email) và đánh dấu đã gửi chống trùng lặp."
        confirmLabel="Xác nhận gửi ngay"
        loading={executing}
        onConfirm={handleConfirmSend}
      />
    </>
  );
}

"use client";

import * as React from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";

interface RevokeKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: LicenseKeyListItem | null;
  onRevoked: (updated: LicenseKeyListItem, returnedToPool: boolean) => void;
}

export function RevokeKeyDialog({
  open,
  onOpenChange,
  target,
  onRevoked,
}: RevokeKeyDialogProps) {
  const [reason, setReason] = React.useState("");
  const [returnToPool, setReturnToPool] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !target) return;
    setReason("");
    setReturnToPool(false);
    setErrorMessage(null);
  }, [open, target]);

  async function handleConfirm() {
    if (!target) return;
    if (reason.trim().length < 3) {
      setErrorMessage("Vui lòng nhập lý do thu hồi tối thiểu 3 ký tự.");
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/customer-keys/${target.key.id}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim(),
          returnToPool: target.canReturnToPool && returnToPool,
        }),
      });
      const json = (await res.json()) as {
        data?: { item: LicenseKeyListItem; returnedToPool: boolean };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể thu hồi mã License Key.");
        return;
      }

      onRevoked(json.data.item, json.data.returnedToPool);
      toast.success(
        json.data.returnedToPool
          ? "Đã thu hồi Key và trả mã về lại Kho dự trữ (Trong kho)."
          : "Đã thu hồi mã License Key thành công.",
      );
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi thu hồi mã License Key.");
    } finally {
      setSubmitting(false);
    }
  }

  const linkedDocs = target?.key.linkedIssuedDocs ?? [];

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-slate-900/35" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <AlertDialog.Title className="text-base font-bold text-slate-900">
            Thu hồi mã License Key?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-1 text-[13px] text-slate-600">
            Mã <strong className="text-slate-900 tabular-nums">{target?.key.keyCode}</strong> sẽ
            chuyển sang trạng thái <strong>Đã thu hồi</strong> và hủy hiệu lực mọi liên kết tự khai
            báo máy đang chờ.
          </AlertDialog.Description>

          <div className="mt-4 space-y-3.5">
            {linkedDocs.length > 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>
                  Key này đang nằm trong văn bản{" "}
                  <strong>{linkedDocs.join(", ")}</strong>. Vui lòng kiểm tra thu hồi hoặc lập lại
                  văn bản nếu cần.
                </span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="revoke-reason-input"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Lý do thu hồi *
              </label>
              <textarea
                id="revoke-reason-input"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Cấp nhầm phiên bản cho khách hàng, thu hồi để cấp lại đúng gói..."
                className="input-cic min-h-[84px] py-2"
              />
            </div>

            {target?.canReturnToPool ? (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={returnToPool}
                  onChange={(e) => setReturnToPool(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-brand-500"
                />
                <span>
                  <strong className="inline-flex items-center gap-1 text-slate-900">
                    <RotateCcw className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
                    Trả mã Key về lại Kho dự trữ (Trong kho)
                  </strong>
                  <span className="mt-0.5 block text-[12px] text-slate-500">
                    Key có nguồn từ Kho và chưa kích hoạt nên có thể đưa lại vào kho sẵn sàng xuất
                    FIFO.
                  </span>
                </span>
              </label>
            ) : null}

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700"
              >
                {errorMessage}
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <button type="button" disabled={submitting} className="btn-secondary-cic">
                Hủy
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
              ) : null}
              <span>
                {target?.canReturnToPool && returnToPool
                  ? "Xác nhận Thu hồi & Trả Kho"
                  : "Xác nhận Thu hồi"}
              </span>
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

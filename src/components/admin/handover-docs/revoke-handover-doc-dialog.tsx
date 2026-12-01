"use client";

import * as React from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { HandoverDocumentListItem } from "@/features/handover-documents/schema";

interface RevokeHandoverDocDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: HandoverDocumentListItem | null;
  onRevoked: (updated: HandoverDocumentListItem) => void;
}

export function RevokeHandoverDocDialog({
  open,
  onOpenChange,
  target,
  onRevoked,
}: RevokeHandoverDocDialogProps) {
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setReason("");
    setErrorMessage(null);
  }, [open]);

  async function handleConfirm() {
    if (!target) return;
    if (reason.trim().length < 3) {
      setErrorMessage("Vui lòng nhập lý do thu hồi tối thiểu 3 ký tự.");
      return;
    }
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/handover-docs/${target.doc.id}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const json = (await res.json()) as {
        data?: HandoverDocumentListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể thu hồi văn bản.");
        return;
      }
      onRevoked(json.data);
      toast.success(`Đã thu hồi hiệu lực văn bản ${json.data.doc.docNumber}.`);
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi thu hồi văn bản.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-slate-900/35" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <AlertDialog.Title className="text-base font-bold text-slate-900">
            Thu hồi hiệu lực văn bản?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-1 text-[13px] text-slate-600">
            Văn bản{" "}
            <strong className="text-slate-900 tabular-nums">{target?.doc.docNumber}</strong> sẽ
            chuyển sang trạng thái <strong>Đã thu hồi</strong>. Trang quét mã QR công khai sẽ báo
            văn bản hết hiệu lực nhưng không tiết lộ lý do nội bộ bên dưới.
          </AlertDialog.Description>

          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="revoke-doc-reason"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Lý do thu hồi (lưu nội bộ) *
              </label>
              <textarea
                id="revoke-doc-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Điều chỉnh thông tin đại diện ký bên nhận để lập bản thay thế..."
                className="input-cic min-h-[84px] py-2"
              />
            </div>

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
              <span>Xác nhận thu hồi</span>
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

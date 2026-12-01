"use client";

import * as React from "react";
import { Loader2, Save, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  KEY_POOL_STATUS_LABELS,
  type KeyPoolListItem,
} from "@/features/key-pool/schema";

interface KeyPoolNoteDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: KeyPoolListItem | null;
  onSaved: (updated: KeyPoolListItem) => void;
}

export function KeyPoolNoteDrawer({
  open,
  onOpenChange,
  target,
  onSaved,
}: KeyPoolNoteDrawerProps) {
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !target) return;
    setNote(target.item.note ?? "");
    setErrorMessage(null);
  }, [open, target]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;
    setErrorMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/key-pool/${target.item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_note", note: note.trim() || null }),
      });
      const json = (await res.json()) as { data?: KeyPoolListItem; error?: string };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể lưu ghi chú.");
        return;
      }
      onSaved(json.data);
      toast.success("Đã cập nhật ghi chú Key trong Kho.");
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi lưu ghi chú.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title="Sửa ghi chú Key trong Kho"
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
            disabled={saving}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="key-pool-note-form"
            className="btn-primary-cic inline-flex items-center gap-1.5"
            disabled={saving}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Lưu ghi chú</span>
          </button>
        </>
      }
    >
      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {target ? (
        <form id="key-pool-note-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Mã License Key</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {target.item.keyCode}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Sản phẩm</span>
              <span className="font-medium text-slate-800 text-right">{target.productName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Trạng thái Kho</span>
              <span className="font-medium text-slate-800">
                {KEY_POOL_STATUS_LABELS[target.item.poolStatus]}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="kp-edit-note"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Ghi chú nội bộ
            </label>
            <textarea
              id="kp-edit-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú nguồn gốc lô nhập hoặc lưu ý xuất kho..."
              className="input-cic min-h-[110px] py-2.5"
            />
          </div>
        </form>
      ) : null}
    </SlideOverPanel>
  );
}

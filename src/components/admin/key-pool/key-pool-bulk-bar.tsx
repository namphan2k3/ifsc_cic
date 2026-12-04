"use client";

import * as React from "react";
import { ArchiveX, Pencil, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface KeyPoolBulkBarProps {
  selectedCount: number;
  retiring: boolean;
  onOpenBulkUpdate: () => void;
  onConfirmBulkRetire: (reason: string) => Promise<void>;
  onClearSelection: () => void;
}

export function KeyPoolBulkBar({
  selectedCount,
  retiring,
  onOpenBulkUpdate,
  onConfirmBulkRetire,
  onClearSelection,
}: KeyPoolBulkBarProps) {
  const [retireDialogOpen, setRetireDialogOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");

  if (selectedCount === 0) return null;

  async function handleConfirm() {
    await onConfirmBulkRetire(reason.trim());
    setReason("");
    setRetireDialogOpen(false);
  }

  return (
    <>
      <div
        data-testid="key-pool-bulk-bar"
        className="flex flex-wrap items-center justify-between gap-2.5 border-b border-brand-200 bg-brand-50/70 px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2 text-[13px] text-slate-800">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-500 px-2 text-[12px] font-bold tabular-nums text-white">
            {selectedCount}
          </span>
          <span className="font-medium">
            Đã chọn <strong className="tabular-nums">{selectedCount}</strong> Key trong kho
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenBulkUpdate}
            data-testid="key-pool-bulk-update-btn"
            className="btn-secondary-cic h-8 px-3 text-[12px]"
          >
            <Pencil className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
            <span>Sửa hàng loạt</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReason("");
              setRetireDialogOpen(true);
            }}
            data-testid="key-pool-bulk-retire-btn"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[12px] font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <ArchiveX className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Hủy khỏi kho hàng loạt</span>
          </button>

          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Bỏ chọn tất cả"
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[12px] font-medium text-slate-500 hover:bg-white/80 hover:text-slate-800"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Bỏ chọn</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={retireDialogOpen}
        onOpenChange={(open) => {
          if (!retiring) setRetireDialogOpen(open);
        }}
        variant="danger"
        title={`Hủy ${selectedCount} Key khỏi Kho dự trữ?`}
        description={`Toàn bộ ${selectedCount} Key đang chọn sẽ chuyển sang trạng thái Đã hủy kho trong 1 giao dịch nguyên tử và không được rút FIFO nữa. Nếu nhập nhầm sản phẩm, bạn vẫn có thể dán lại các mã này vào đúng sản phẩm sau khi hủy.`}
        confirmLabel={`Xác nhận hủy ${selectedCount} Key`}
        loading={retiring}
        onConfirm={handleConfirm}
      >
        <div>
          <label
            htmlFor="kp-bulk-retire-reason"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Lý do hủy chung (tùy chọn)
          </label>
          <input
            id="kp-bulk-retire-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="VD: Nhập nhầm SKU lô enjiCAD 2027, hủy để dán lại..."
            maxLength={500}
            className="input-cic"
          />
        </div>
      </ConfirmDialog>
    </>
  );
}

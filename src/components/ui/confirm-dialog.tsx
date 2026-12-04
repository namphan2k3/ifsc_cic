"use client";

import type * as React from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "brand" | "danger";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  variant = "brand",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="cic-overlay fixed inset-0 z-50 bg-slate-900/30" />
        <AlertDialog.Content className="cic-dialog-centered fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <AlertDialog.Title className="text-base font-bold text-slate-900">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
            {description}
          </AlertDialog.Description>
          {children ? <div className="mt-4">{children}</div> : null}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <button type="button" disabled={loading} className="btn-secondary-cic">
                {cancelLabel}
              </button>
            </AlertDialog.Cancel>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onConfirm()}
              className={variant === "danger" ? "btn-danger-cic" : "btn-primary-cic"}
            >
              {loading ? "Đang xử lý..." : confirmLabel}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

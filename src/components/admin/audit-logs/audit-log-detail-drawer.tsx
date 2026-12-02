"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  AUDIT_ACTOR_TYPE_LABELS,
  AUDIT_ENTITY_LABELS,
  type AuditLog,
} from "@/features/audit-logs/schema";

interface AuditLogDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: AuditLog | null;
}

function formatDateTimeVn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(d);
}

export function AuditLogDetailDrawer({
  open,
  onOpenChange,
  target,
}: AuditLogDetailDrawerProps) {
  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={target ? target.action : "Chi tiết Nhật ký Audit"}
      description={
        target
          ? `${AUDIT_ACTOR_TYPE_LABELS[target.actorType]} · ${formatDateTimeVn(target.createdAt)}`
          : undefined
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.75} />
            <span>Bản ghi bất biến — đã tự động che khóa bí mật</span>
          </span>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
          >
            Đóng
          </button>
        </div>
      }
    >
      {target ? (
        <div className="space-y-4" data-testid="audit-log-detail-body">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Người thực hiện
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {target.actorName ?? target.actorId ?? "Hệ thống"}
              </div>
              <div className="text-[11px] text-slate-400">
                {AUDIT_ACTOR_TYPE_LABELS[target.actorType]}
                {target.actorId ? ` · ${target.actorId}` : ""}
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Đối tượng tác động
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {AUDIT_ENTITY_LABELS[target.entityType] ?? target.entityType}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                ID: {target.entityId ?? "—"}
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Địa chỉ IP
              </div>
              <div className="mt-0.5 font-medium text-slate-800 tabular-nums">
                {target.ipAddress ?? "Không ghi nhận"}
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Thời điểm (Giờ Việt Nam)
              </div>
              <div className="mt-0.5 font-medium text-slate-800 tabular-nums">
                {formatDateTimeVn(target.createdAt)}
              </div>
            </div>
          </div>

          <div>
            <div className="label-cic">
              Chi tiết thay đổi (JSON đã lọc bí mật)
            </div>
            <pre
              className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800 whitespace-pre-wrap break-all"
              data-testid="audit-log-diff-json"
            >
              {JSON.stringify(target.diffSummary, null, 2)}
            </pre>
          </div>
        </div>
      ) : null}
    </SlideOverPanel>
  );
}

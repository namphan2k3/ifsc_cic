"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, KeyRound, MonitorOff } from "lucide-react";

interface CustomerKeysKpiStripProps {
  activeTotal: number;
  activated: number;
  expiringOrExpired: number;
  unassignedPc: number;
}

export function CustomerKeysKpiStrip({
  activeTotal,
  activated,
  expiringOrExpired,
  unassignedPc,
}: CustomerKeysKpiStripProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Đang cấp hiệu lực</span>
          <KeyRound className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {activeTotal}
        </div>
        <div className="mt-1 text-[12px] text-slate-500">Không tính mã đã thu hồi</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Đang hoạt động</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {activated}
        </div>
        <div className="mt-1 text-[12px] text-emerald-700">Đã kích hoạt hợp lệ</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Sắp hạn / Hết hạn</span>
          <AlertTriangle className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {expiringOrExpired}
        </div>
        <div className="mt-1 text-[12px] text-amber-700">Cần theo dõi gia hạn</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Chưa khai báo máy</span>
          <MonitorOff className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {unassignedPc}
        </div>
        <div className="mt-1 text-[12px] text-slate-500">Chờ IT khách điền tên máy</div>
      </div>
    </div>
  );
}

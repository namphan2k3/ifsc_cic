"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  KeyRound,
  LifeBuoy,
  Lock,
  ShieldAlert,
  ShieldOff,
  XCircle,
} from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type {
  DashboardKpis,
  DashboardLifecycleCounts,
} from "@/features/admin-dashboard/schema";

interface AdminDashboardKpiSectionProps {
  kpis: DashboardKpis;
  lifecycle: DashboardLifecycleCounts;
}

export function AdminDashboardKpiSection({
  kpis,
  lifecycle,
}: AdminDashboardKpiSectionProps) {
  const poolStockPct =
    kpis.totalPoolCount > 0
      ? Math.round((kpis.inStockPoolCount / kpis.totalPoolCount) * 100)
      : 0;
  const expiringPct =
    kpis.activeCicKeysCount > 0
      ? Math.min(100, Math.round((kpis.expiringSoonCount / kpis.activeCicKeysCount) * 100))
      : 0;
  const portalCoveragePct =
    kpis.activeCustomersCount > 0
      ? Math.round((kpis.customersWithPortalCount / kpis.activeCustomersCount) * 100)
      : 0;
  const openTicketsBarPct =
    kpis.openSupportCount > 0 ? Math.min(100, Math.max(18, kpis.openSupportCount * 20)) : 0;

  const poolCardInner = (
    <>
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <span className="truncate">Kho Keys sẵn sàng</span>
        {kpis.canNavigateKeyPool ? (
          <Archive className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
        ) : (
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-300" strokeWidth={1.75} />
        )}
      </div>
      <div className="text-[26px] font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
        {kpis.inStockPoolCount}
      </div>
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-0.5 text-slate-500">
            <span>
              {kpis.canNavigateKeyPool ? "Tồn kho / Tổng nhập" : "Chỉ xem tồn kho"}
            </span>
            {kpis.canNavigateKeyPool ? (
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-indigo-500" />
            ) : null}
          </span>
          <span className="font-semibold text-indigo-600 tabular-nums">
            {kpis.inStockPoolCount}/{kpis.totalPoolCount}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{ width: `${poolStockPct}%` }}
          />
        </div>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      {/* Row 1: 5 Clickable Executive KPI Cards (preserving 5-col symmetry across all roles) */}
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 sm:gap-4"
        data-testid="dashboard-kpi-grid"
      >
        {/* 1. Key CIC đang hiệu lực */}
        <Link
          href="/admin/customer-keys"
          className="group cic-kpi-card-interactive cic-kpi-glow-orange"
          data-testid="kpi-active-keys"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="truncate">Key CIC hiệu lực</span>
            <KeyRound className="h-4 w-4 shrink-0 text-brand-400" strokeWidth={1.75} />
          </div>
          <div className="text-[26px] font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            {kpis.activeCicKeysCount}
          </div>
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-0.5 text-slate-500">
                <span>Đã gán máy</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </span>
              <span className="font-semibold text-brand-600 tabular-nums">
                {kpis.assignedCicKeysCount} ({kpis.assignedCicKeysPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-500 transition-all"
                style={{ width: `${kpis.assignedCicKeysPct}%` }}
              />
            </div>
          </div>
        </Link>

        {/* 2. Sắp hết hạn <= 30 ngày */}
        <Link
          href="/admin/customer-keys?status=expiring_soon"
          className="group cic-kpi-card-interactive cic-kpi-glow-amber"
          data-testid="kpi-expiring-soon"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="truncate">Sắp hết hạn ≤ 30d</span>
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" strokeWidth={1.75} />
          </div>
          <div className="text-[26px] font-bold leading-none text-amber-600 sm:text-[28px] tabular-nums">
            {kpis.expiringSoonCount}
          </div>
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-0.5 text-slate-500">
                <span>Đã quá hạn</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-amber-500" />
              </span>
              <span className="font-semibold text-rose-600 tabular-nums">
                {kpis.expiredCount} key
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{ width: `${expiringPct}%` }}
              />
            </div>
          </div>
        </Link>

        {/* 3. Kho Keys sẵn sàng xuất (read-only card for sales_viewer — no 403 link) */}
        {kpis.canNavigateKeyPool ? (
          <Link
            href="/admin/key-pool?status=in_stock"
            className="group cic-kpi-card-interactive cic-kpi-glow-indigo"
            data-testid="kpi-key-pool"
          >
            {poolCardInner}
          </Link>
        ) : (
          <div
            className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5"
            data-testid="kpi-key-pool-readonly"
          >
            {poolCardInner}
          </div>
        )}

        {/* 4. Yêu cầu hỗ trợ đang mở */}
        <Link
          href="/admin/support-requests?status=open"
          className="group cic-kpi-card-interactive cic-kpi-glow-rose"
          data-testid="kpi-open-support"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="truncate">Hỗ trợ đang mở</span>
            <LifeBuoy className="h-4 w-4 shrink-0 text-rose-500" strokeWidth={1.75} />
          </div>
          <div className="text-[26px] font-bold leading-none text-rose-600 sm:text-[28px] tabular-nums">
            {kpis.openSupportCount}
          </div>
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-0.5 text-slate-500">
                <span>Mới / Đang xử lý</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-rose-500" />
              </span>
              <span className="font-semibold text-slate-700 tabular-nums">
                {kpis.openTicketsNewCount} / {kpis.openTicketsProcessingCount}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-rose-500 transition-all"
                style={{ width: `${openTicketsBarPct}%` }}
              />
            </div>
          </div>
        </Link>

        {/* 5. Khách hàng đang hoạt động */}
        <Link
          href="/admin/customers"
          className="group cic-kpi-card-interactive cic-kpi-glow-emerald sm:col-span-2 lg:col-span-1"
          data-testid="kpi-customers"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="truncate">Khách hàng đơn vị</span>
            <Building2 className="h-4 w-4 shrink-0 text-emerald-500" strokeWidth={1.75} />
          </div>
          <div className="text-[26px] font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            {kpis.activeCustomersCount}
          </div>
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-0.5 text-slate-500">
                <span>Đã bật Portal</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-emerald-500" />
              </span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {kpis.enabledPortalAccountsCount} TK ({portalCoveragePct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${portalCoveragePct}%` }}
              />
            </div>
          </div>
        </Link>
      </div>

      {/* Row 2: 6 Pastel BD-16 Key Lifecycle Status Cards */}
      <div
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3"
        data-testid="dashboard-lifecycle-strip"
      >
        <Link
          href="/admin/customer-keys?status=initialized"
          className="group rounded-xl border border-cyan-200/70 bg-cyan-50/70 px-3.5 py-3 transition-colors hover:border-cyan-300 hover:bg-cyan-50"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-cyan-800">
            <span className="truncate">Chờ kích hoạt hãng</span>
            <Clock className="h-3.5 w-3.5 shrink-0 text-cyan-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-xl font-bold text-cyan-900 tabular-nums">
            {lifecycle.awaitingVendorActivation}
          </div>
        </Link>

        <Link
          href="/admin/customer-keys?status=activated"
          className="group rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-3 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-emerald-800">
            <span className="truncate">Đang hiệu lực</span>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-xl font-bold text-emerald-900 tabular-nums">
            {lifecycle.valid}
          </div>
        </Link>

        <Link
          href="/admin/customer-keys?status=expiring_soon"
          className="group rounded-xl border border-amber-200/80 bg-amber-50/75 px-3.5 py-3 transition-colors hover:border-amber-300 hover:bg-amber-50"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-amber-800">
            <span className="truncate">Sắp hết hạn</span>
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-xl font-bold text-amber-900 tabular-nums">
            {lifecycle.expiringSoon}
          </div>
        </Link>

        <Link
          href="/admin/customer-keys?status=expired"
          className="group rounded-xl border border-rose-200/80 bg-rose-50/70 px-3.5 py-3 transition-colors hover:border-rose-300 hover:bg-rose-50"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-rose-800">
            <span className="truncate">Đã hết hạn</span>
            <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-xl font-bold text-rose-900 tabular-nums">
            {lifecycle.expired}
          </div>
        </Link>

        <Link
          href="/admin/customer-keys?status=revoked"
          className="group rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-3 transition-colors hover:border-slate-300 hover:bg-slate-100"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-600">
            <span className="truncate">Đã thu hồi</span>
            <ShieldOff className="h-3.5 w-3.5 shrink-0 text-slate-400" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-xl font-bold text-slate-700 tabular-nums">
            {lifecycle.revoked}
          </div>
        </Link>

        {/* Non-clickable aggregate count for customer self-managed internal keys (Tenant Isolation) */}
        <div
          className="rounded-xl border border-slate-200/80 bg-slate-100/50 px-3.5 py-3"
          data-testid="lifecycle-self-managed-readonly"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-600">
            <span className="truncate">Khách tự quản lý</span>
            <InfoTooltip content="Số liệu tổng hợp Key phần mềm nội bộ khách hàng tự nhập trên Cổng Khách hàng trong phạm vi phụ trách. CIC chỉ thống kê số lượng, không xem chi tiết mã Key." />
          </div>
          <div className="mt-1.5 text-xl font-bold text-slate-700 tabular-nums">
            {lifecycle.customerSelfManaged}
          </div>
        </div>
      </div>
    </div>
  );
}

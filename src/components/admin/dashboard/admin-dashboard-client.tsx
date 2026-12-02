"use client";

import * as React from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { AdminDashboardData } from "@/features/admin-dashboard/schema";
import { AdminDashboardKpiSection } from "./admin-dashboard-kpi-section";
import { AdminDashboardCharts } from "./admin-dashboard-charts";
import { AdminDashboardActionTables } from "./admin-dashboard-action-tables";

interface AdminDashboardClientProps {
  initialData: AdminDashboardData;
}

export function AdminDashboardClient({
  initialData,
}: AdminDashboardClientProps) {
  const [data, setData] = React.useState<AdminDashboardData>(initialData);
  const [refreshing, setRefreshing] = React.useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      const body = (await res.json()) as {
        data?: AdminDashboardData;
        error?: string;
      };
      if (!res.ok || !body.data) {
        toast.error(body.error ?? "Không thể làm mới số liệu tổng quan.");
        return;
      }
      setData(body.data);
      toast.success("Đã cập nhật số liệu Tổng quan mới nhất.");
    } catch {
      toast.error("Lỗi kết nối khi làm mới số liệu.");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="cic-page-title inline-flex items-center gap-1.5">
            <span>Tổng quan Quản trị</span>
            <InfoTooltip content="Báo cáo điều hành bản quyền phần mềm CIC theo thời gian thực. Mọi số liệu KPI, trạng thái và biểu đồ tự động lọc theo Phạm vi Dữ liệu (Data Scope) của tài khoản đang đăng nhập." />
          </h1>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600"
            data-testid="dashboard-scope-badge"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-brand-500" strokeWidth={1.75} />
            <span>{data.dataScopeLabel}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="btn-secondary-cic"
          data-testid="dashboard-refresh-btn"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            strokeWidth={1.75}
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Row 1 & Row 2: 5 KPI Cards + 6 Pastel Lifecycle Cards */}
      <AdminDashboardKpiSection kpis={data.kpis} lifecycle={data.lifecycle} />

      {/* Row 3: Recharts ComposedChart + Product Donut */}
      <AdminDashboardCharts
        monthlySeries={data.monthlySeries}
        productDistribution={data.productDistribution}
        productDistributionTotal={data.productDistributionTotal}
      />

      {/* Row 4: Top 10 Expiring Keys + Open Support Tickets & Automation Health */}
      <AdminDashboardActionTables
        expiringKeys={data.expiringKeys}
        openTickets={data.openTickets}
        automation={data.automation}
      />
    </div>
  );
}

"use client";

import * as React from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type {
  DashboardMonthlyPoint,
  DashboardProductSlice,
} from "@/features/admin-dashboard/schema";
import {
  DASHBOARD_CHART_COLORS,
  getDonutSliceColor,
} from "./dashboard-chart-theme";

interface AdminDashboardChartsProps {
  monthlySeries: DashboardMonthlyPoint[];
  productDistribution: DashboardProductSlice[];
  productDistributionTotal: number;
}

export function AdminDashboardCharts({
  monthlySeries,
  productDistribution,
  productDistributionTotal,
}: AdminDashboardChartsProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const firstForecastLabel = React.useMemo(
    () => monthlySeries.find((p) => p.isForecast)?.label ?? null,
    [monthlySeries],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: 15-Month ComposedChart (12 past months + 3 forecast months) */}
      <section
        className="cic-surface-card flex flex-col justify-between space-y-4 lg:col-span-8"
        data-testid="dashboard-composed-chart"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-[15px] font-bold text-slate-900">
            <span>Xu hướng Bàn giao, Tái ký & Hỗ trợ (12 tháng + 3 tháng tới)</span>
            <InfoTooltip content="Cột cam: Key CIC mới bàn giao theo tháng. Đường xanh cyan: Làn sóng Key đến hạn tái ký (kéo trước +3 tháng). Đường hồng: Yêu cầu hỗ trợ kỹ thuật / gia hạn phát sinh." />
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" />
              <span>Bàn giao mới</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
              <span>Đến hạn tái ký</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-pink-400" />
              <span>Yêu cầu hỗ trợ</span>
            </span>
          </div>
        </div>

        <div className="h-[320px] w-full min-w-0">
          {mounted ? (
            <ResponsiveContainer width="100%" height={320} minWidth={0}>
              <ComposedChart
                data={monthlySeries}
                margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="cicExpiringGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={DASHBOARD_CHART_COLORS.expiringArea}
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="100%"
                      stopColor={DASHBOARD_CHART_COLORS.expiringArea}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke={DASHBOARD_CHART_COLORS.gridStroke}
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: DASHBOARD_CHART_COLORS.axisText, fontSize: 11 }}
                  axisLine={{ stroke: DASHBOARD_CHART_COLORS.gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: DASHBOARD_CHART_COLORS.axisText, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: DASHBOARD_CHART_COLORS.tooltipBorder,
                    backgroundColor: DASHBOARD_CHART_COLORS.tooltipBg,
                    fontSize: 12,
                    boxShadow: "0 10px 24px -10px rgb(15 23 42 / 0.16)",
                  }}
                  labelFormatter={(label, payload) => {
                    const isForecast = Boolean(payload?.[0]?.payload?.isForecast);
                    return isForecast
                      ? `Tháng ${String(label)} (Dự báo tái ký)`
                      : `Tháng ${String(label)}`;
                  }}
                />
                {firstForecastLabel ? (
                  <ReferenceLine
                    x={firstForecastLabel}
                    stroke={DASHBOARD_CHART_COLORS.forecastRefLine}
                    strokeDasharray="4 4"
                    label={{
                      value: "Dự báo",
                      position: "insideTopRight",
                      fill: DASHBOARD_CHART_COLORS.axisText,
                      fontSize: 10,
                    }}
                  />
                ) : null}
                <Bar
                  dataKey="issuedCount"
                  name="Key mới bàn giao"
                  fill={DASHBOARD_CHART_COLORS.issuedBar}
                  radius={[6, 6, 0, 0]}
                  barSize={18}
                  isAnimationActive={true}
                  animationDuration={550}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="expiringCount"
                  name="Key đến hạn tái ký"
                  stroke={DASHBOARD_CHART_COLORS.expiringArea}
                  strokeWidth={2.25}
                  fill="url(#cicExpiringGradient)"
                  dot={{ r: 3, fill: DASHBOARD_CHART_COLORS.expiringArea }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={true}
                  animationDuration={550}
                  animationEasing="ease-out"
                />
                <Line
                  type="monotone"
                  dataKey="supportCount"
                  name="Yêu cầu hỗ trợ"
                  stroke={DASHBOARD_CHART_COLORS.supportLine}
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: DASHBOARD_CHART_COLORS.supportLine }}
                  activeDot={{ r: 4.5 }}
                  isAnimationActive={true}
                  animationDuration={550}
                  animationEasing="ease-out"
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[320px] w-full animate-pulse rounded-xl bg-slate-100/70" />
          )}
        </div>
      </section>

      {/* Right: Product Distribution Donut Chart */}
      <section
        className="cic-surface-card flex flex-col justify-between space-y-4 lg:col-span-4"
        data-testid="dashboard-donut-chart"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-[15px] font-bold text-slate-900">
            <span>Phân bổ theo Sản phẩm</span>
            <InfoTooltip content="Tỷ trọng Key CIC đang hiệu lực (không tính Key đã thu hồi) theo từng phần mềm. Hiển thị tối đa 6 sản phẩm dẫn đầu và gộp phần còn lại vào nhóm Sản phẩm khác." />
          </h2>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            {productDistribution.length} nhóm
          </span>
        </div>

        {productDistribution.length === 0 ? (
          <div className="flex h-[218px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
            Chưa có Key CIC hiệu lực trong phạm vi này.
          </div>
        ) : (
          <div className="relative h-[218px] w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height={218} minWidth={0}>
                <PieChart>
                  <Pie
                    data={productDistribution}
                    dataKey="count"
                    nameKey="productName"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={2}
                    strokeWidth={0}
                    isAnimationActive={true}
                    animationBegin={0}
                    animationDuration={550}
                    animationEasing="ease-out"
                  >
                    {productDistribution.map((entry, idx) => (
                      <Cell key={entry.productId} fill={getDonutSliceColor(idx)} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      `${value} key`,
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: 10,
                      borderColor: DASHBOARD_CHART_COLORS.tooltipBorder,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[218px] w-full animate-pulse rounded-xl bg-slate-100/70" />
            )}

            {/* Center KPI overlay */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Tổng số
              </span>
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {productDistributionTotal}
              </span>
            </div>
          </div>
        )}

        {/* Compact Legend List */}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          {productDistribution.map((slice, idx) => (
            <div
              key={slice.productId}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getDonutSliceColor(idx) }}
                />
                <span className="truncate font-medium text-slate-700">
                  {slice.productName}
                </span>
              </div>
              <div className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {slice.count}{" "}
                <span className="font-normal text-slate-400">({slice.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

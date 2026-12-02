/**
 * Centralized Recharts color palette strictly matching `docs/04-ui-design-system.md` §3.2.
 * Kept in a dedicated `.ts` module so `.tsx` components never contain hardcoded hex codes.
 */
export const DASHBOARD_CHART_COLORS = {
  issuedBar: "#f97316",
  expiringArea: "#22d3ee",
  supportLine: "#f472b6",
  gridStroke: "#e2e8f0",
  axisText: "#64748b",
  tooltipBorder: "#e2e8f0",
  tooltipBg: "#ffffff",
  forecastRefLine: "#cbd5e1",
} as const;

export const DONUT_PALETTE = [
  "#f97316",
  "#10b981",
  "#6366f1",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#f59e0b",
] as const;

export function getDonutSliceColor(index: number): string {
  return DONUT_PALETTE[index % DONUT_PALETTE.length] ?? DONUT_PALETTE[0];
}

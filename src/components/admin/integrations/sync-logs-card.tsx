"use client";

import * as React from "react";
import { Activity, Eye, Loader2, RefreshCw } from "lucide-react";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import type {
  IntegrationSyncLog,
  SyncStatus,
} from "@/features/integration-sync-logs/schema";

interface SyncLogsCardProps {
  logs: IntegrationSyncLog[];
  refreshing: boolean;
  onRefresh: () => void;
}

const STATUS_LABEL: Record<SyncStatus, string> = {
  running: "Đang chạy...",
  success: "Thành công",
  partial: "Hoàn tất 1 phần",
  failed: "Thất bại",
};

const STATUS_CLASS: Record<SyncStatus, string> = {
  running: "bg-amber-50 text-amber-700",
  success: "bg-emerald-50 text-emerald-700",
  partial: "bg-sky-50 text-sky-700",
  failed: "bg-rose-50 text-rose-700",
};

const PROVIDER_LABEL: Record<string, string> = {
  vendor_multi_sync: "Đồng bộ hạn & OpenAPI hãng",
  cic_erp_sync: "Đồng bộ Hợp đồng CIC ERP",
};

function formatTimeVn(iso: string | null): string {
  if (!iso) return "—";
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

export function SyncLogsCard({
  logs,
  refreshing,
  onRefresh,
}: SyncLogsCardProps) {
  const [selected, setSelected] = React.useState<IntegrationSyncLog | null>(null);

  return (
    <>
      <section
        className="cic-surface-card space-y-4 p-4 sm:p-5"
        data-testid="sync-logs-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-600" strokeWidth={1.75} />
            <h2 className="text-[15px] font-bold text-slate-900">
              Lịch sử Chạy Đồng bộ (20 lượt gần nhất)
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="btn-secondary-cic h-8 px-2.5 text-xs"
            data-testid="refresh-sync-logs-btn"
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Làm mới</span>
          </button>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-500">
                  Tác vụ &amp; Kích hoạt
                </th>
                <th className="cic-grid-th w-36 text-left text-slate-500">
                  Trạng thái
                </th>
                <th className="cic-grid-th w-40 text-left text-slate-500">
                  Kết quả xử lý
                </th>
                <th className="cic-grid-th w-44 text-left text-slate-500">
                  Thời gian (VN)
                </th>
                <th className="cic-grid-th w-20 text-right text-slate-500">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="cic-grid-cell py-8 text-center text-xs text-slate-400"
                  >
                    Chưa có lịch sử chạy đồng bộ nào.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id}>
                    <td className="cic-grid-cell">
                      <div className="cic-grid-strong text-slate-900">
                        {PROVIDER_LABEL[row.provider] ?? row.provider}
                      </div>
                      <div className="cic-grid-sub text-slate-400">
                        {row.syncMode === "manual" ? "Chạy thủ công" : "Cron định kỳ"} ·{" "}
                        {row.triggeredBy ?? "Hệ thống"}
                      </div>
                    </td>
                    <td className="cic-grid-cell">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[row.status]}`}
                      >
                        {row.status === "running" ? (
                          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                        ) : null}
                        {STATUS_LABEL[row.status]}
                      </span>
                    </td>
                    <td className="cic-grid-cell tabular-nums">
                      <div className="text-xs font-semibold text-slate-800">
                        Quét: {row.recordsProcessed} · Cập nhật: {row.recordsUpdated}
                      </div>
                      {row.recordsCreated > 0 ? (
                        <div className="text-[11px] text-slate-400">
                          Tạo mới: {row.recordsCreated}
                        </div>
                      ) : null}
                    </td>
                    <td className="cic-grid-cell text-xs text-slate-600 tabular-nums">
                      <div>{formatTimeVn(row.startedAt)}</div>
                      {row.finishedAt ? (
                        <div className="text-[11px] text-slate-400">
                          Xong: {formatTimeVn(row.finishedAt)}
                        </div>
                      ) : null}
                    </td>
                    <td className="cic-grid-cell text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        aria-label="Xem chi tiết đồng bộ"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {logs.map((row) => (
            <div
              key={row.id}
              className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-[13px] font-semibold text-slate-900">
                  {PROVIDER_LABEL[row.provider] ?? row.provider}
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[row.status]}`}
                >
                  {STATUS_LABEL[row.status]}
                </span>
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                Quét: {row.recordsProcessed} · Cập nhật: {row.recordsUpdated} ·{" "}
                {formatTimeVn(row.startedAt)}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelected(row)}
                  className="btn-secondary-cic h-8 px-2.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Xem chi tiết</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <SlideOverPanel
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        size="md"
        title="Chi tiết phiên đồng bộ"
        description={
          selected
            ? `${PROVIDER_LABEL[selected.provider] ?? selected.provider} · ${formatTimeVn(selected.startedAt)}`
            : undefined
        }
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
          </div>
        }
      >
        {selected ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums">
              <div>
                <div className="text-[11px] text-slate-400">Trạng thái</div>
                <div className="font-semibold text-slate-900">
                  {STATUS_LABEL[selected.status]}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Người kích hoạt</div>
                <div className="font-semibold text-slate-900">
                  {selected.triggeredBy ?? "Hệ thống"}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Số bản ghi quét</div>
                <div className="font-semibold text-slate-900">
                  {selected.recordsProcessed}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Số bản ghi cập nhật</div>
                <div className="font-semibold text-slate-900">
                  {selected.recordsUpdated}
                </div>
              </div>
            </div>

            <div>
              <div className="label-cic">Thông tin kỹ thuật / Lỗi (JSON)</div>
              <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap break-all">
                {JSON.stringify(selected.errorDetails ?? { message: "Không có lỗi phát sinh." }, null, 2)}
              </pre>
            </div>
          </div>
        ) : null}
      </SlideOverPanel>
    </>
  );
}

"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";

interface IssueCustomerKeysSourceSectionProps {
  sourceMode: "fifo_pool" | "manual_paste";
  onSourceModeChange: (mode: "fifo_pool" | "manual_paste") => void;
  quantity: string;
  onQuantityChange: (value: string) => void;
  requestedCount: number;
  matchingStockCount: number;
  rawText: string;
  onRawTextChange: (value: string) => void;
  overIssuanceInfo: { projected: number; purchased: number } | null;
  isSubscription?: boolean;
}

export function IssueCustomerKeysSourceSection({
  sourceMode,
  onSourceModeChange,
  quantity,
  onQuantityChange,
  requestedCount,
  matchingStockCount,
  rawText,
  onRawTextChange,
  overIssuanceInfo,
  isSubscription = false,
}: IssueCustomerKeysSourceSectionProps) {
  return (
    <div className="space-y-3">
      <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 text-[12.5px] font-medium">
        <button
          type="button"
          aria-pressed={sourceMode === "fifo_pool"}
          data-testid="issue-source-fifo-pool"
          onClick={() => onSourceModeChange("fifo_pool")}
          className={`rounded-lg px-3 py-1.5 transition-colors ${
            sourceMode === "fifo_pool"
              ? "bg-white text-brand-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Rút FIFO từ Kho dự trữ
        </button>
        <button
          type="button"
          aria-pressed={sourceMode === "manual_paste"}
          data-testid="issue-source-manual-paste"
          onClick={() => onSourceModeChange("manual_paste")}
          className={`rounded-lg px-3 py-1.5 transition-colors ${
            sourceMode === "manual_paste"
              ? "bg-white text-brand-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Nhập thẳng Key hãng (Theo đơn)
        </button>
      </div>
      {isSubscription && sourceMode === "manual_paste" ? (
        <p className="text-[11.5px] text-slate-500">
          Gói thuê bao có hạn — mặc định nhập thẳng Key hãng theo đơn đặt hàng (Back-to-Back).
        </p>
      ) : null}

      {sourceMode === "fifo_pool" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="issue-quantity"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Số lượng rút từ Kho *
            </label>
            <input
              id="issue-quantity"
              type="number"
              min={1}
              max={500}
              required
              value={quantity}
              onChange={(e) => onQuantityChange(e.target.value)}
              className="input-cic tabular-nums font-semibold"
            />
          </div>
          <div className="flex items-end">
            <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600 tabular-nums">
              Tồn kho phù hợp sẵn sàng:{" "}
              <strong
                className={
                  matchingStockCount >= requestedCount
                    ? "text-emerald-700"
                    : "text-rose-600"
                }
              >
                {matchingStockCount} Key
              </strong>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <label
            htmlFor="issue-raw-keys"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Danh sách mã License Key (mỗi dòng 1 mã) *
          </label>
          <textarea
            id="issue-raw-keys"
            required
            rows={4}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            placeholder={"ENJI-2026-PRO-XXXX-0001\nENJI-2026-PRO-XXXX-0002"}
            className="input-cic min-h-[100px] py-2 tabular-nums"
          />
        </div>
      )}

      {overIssuanceInfo ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>
            Số lượng cấp vượt mức mua trên dòng Hợp đồng (
            <strong className="tabular-nums">
              {overIssuanceInfo.projected}/{overIssuanceInfo.purchased}
            </strong>
            ). Hệ thống vẫn cho phép cấp nhưng bắt buộc ghi rõ lý do vào Ghi chú nội bộ.
          </span>
        </div>
      ) : null}
    </div>
  );
}

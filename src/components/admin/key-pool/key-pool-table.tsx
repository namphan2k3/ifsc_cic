"use client";

import * as React from "react";
import { ArchiveX, Copy, Pencil, RefreshCw } from "lucide-react";
import {
  KEY_POOL_STATUS_LABELS,
  type KeyPoolListItem,
  type KeyPoolStatus,
} from "@/features/key-pool/schema";
import { formatPoolDate } from "./key-pool-kpi-strip";

const STATUS_BADGE_CLASS: Record<KeyPoolStatus, string> = {
  in_stock: "bg-emerald-50 text-emerald-700",
  allocated: "bg-slate-100 text-slate-600",
  retired: "bg-rose-50 text-rose-700",
};

interface KeyPoolTableProps {
  items: KeyPoolListItem[];
  canManage: boolean;
  vendorApiEnabled: boolean;
  checkingPoolId: string | null;
  selectedIds: ReadonlySet<string>;
  allInStockSelected: boolean;
  someInStockSelected: boolean;
  inStockCount: number;
  onToggleSelectAll: () => void;
  onToggleSelectRow: (id: string) => void;
  onCopyKey: (keyCode: string) => void;
  onCheckVendor: (row: KeyPoolListItem) => void;
  onEditNote: (row: KeyPoolListItem) => void;
  onRetireSingle: (row: KeyPoolListItem) => void;
}

export function KeyPoolTable({
  items,
  canManage,
  vendorApiEnabled,
  checkingPoolId,
  selectedIds,
  allInStockSelected,
  someInStockSelected,
  inStockCount,
  onToggleSelectAll,
  onToggleSelectRow,
  onCopyKey,
  onCheckVendor,
  onEditNote,
  onRetireSingle,
}: KeyPoolTableProps) {
  const selectAllRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someInStockSelected && !allInStockSelected;
    }
  }, [someInStockSelected, allInStockSelected]);

  if (items.length === 0) {
    return (
      <div className="px-6 py-12 text-center text-[13px] text-slate-500">
        Không có mã License Key nào khớp bộ lọc hiện tại.
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left">
          <thead className="cic-grid-head">
            <tr>
              {canManage ? (
                <th className="cic-grid-th w-10">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    aria-label="Chọn tất cả Key trong kho đang lọc"
                    title="Chọn tất cả Key trong kho đang lọc"
                    checked={allInStockSelected && inStockCount > 0}
                    disabled={inStockCount === 0}
                    onChange={onToggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-40"
                  />
                </th>
              ) : null}
              <th className="cic-grid-th">Mã License Key</th>
              <th className="cic-grid-th">Sản phẩm / Phiên bản</th>
              <th className="cic-grid-th">Trạng thái Kho</th>
              <th className="cic-grid-th">Nhập kho &amp; Ghi chú</th>
              <th className="cic-grid-th w-[110px] text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="cic-grid-body tabular-nums">
            {items.map((row) => {
              const selectable = row.item.poolStatus === "in_stock";
              const isSelected = selectedIds.has(row.item.id);
              return (
                <tr
                  key={row.item.id}
                  className={isSelected ? "bg-brand-50/40" : "hover:bg-slate-50/70"}
                >
                  {canManage ? (
                    <td className="cic-grid-cell w-10">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${row.item.keyCode}`}
                        checked={isSelected}
                        disabled={!selectable}
                        onChange={() => onToggleSelectRow(row.item.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-30"
                      />
                    </td>
                  ) : null}
                  <td className="cic-grid-cell">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{row.item.keyCode}</span>
                      {!row.isMasked ? (
                        <button
                          type="button"
                          onClick={() => onCopyKey(row.item.keyCode)}
                          aria-label="Sao chép mã Key"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      ) : null}
                    </div>
                    {row.item.expiredAt ? (
                      <div className="text-[11px] text-slate-500">
                        Hạn dự trữ: {formatPoolDate(row.item.expiredAt)}
                      </div>
                    ) : null}
                  </td>
                  <td className="cic-grid-cell">
                    <div className="font-medium text-slate-900">{row.productName}</div>
                    <div className="text-[12px] text-slate-500">
                      {row.productCode}
                      {row.item.version ? ` · v${row.item.version}` : ""}
                      {row.item.licenseTypeLabel ? ` · ${row.item.licenseTypeLabel}` : ""}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASS[row.item.poolStatus]}`}
                    >
                      {KEY_POOL_STATUS_LABELS[row.item.poolStatus]}
                    </span>
                    {row.item.allocatedAt ? (
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Xuất: {formatPoolDate(row.item.allocatedAt)}
                      </div>
                    ) : null}
                  </td>
                  <td className="cic-grid-cell">
                    <div className="text-[12px] text-slate-700">
                      {formatPoolDate(row.item.createdAt)} · {row.item.importedBy ?? "Hệ thống"}
                    </div>
                    {row.item.note ? (
                      <div className="max-w-[260px] truncate text-[12px] text-slate-500">
                        {row.item.note}
                      </div>
                    ) : null}
                  </td>
                  <td className="cic-grid-cell text-right">
                    {canManage ? (
                      <div className="inline-flex items-center gap-1">
                        {vendorApiEnabled &&
                        selectable &&
                        row.expiryMode === "vendor_api" ? (
                          <button
                            type="button"
                            onClick={() => onCheckVendor(row)}
                            disabled={checkingPoolId !== null}
                            aria-label="Kiểm tra hãng"
                            title="Kiểm tra trạng thái OpenAPI hãng"
                            data-testid={`pool-check-vendor-${row.item.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:opacity-40"
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${checkingPoolId === row.item.id ? "animate-spin text-brand-600" : ""}`}
                              strokeWidth={1.75}
                            />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onEditNote(row)}
                          aria-label="Sửa ghi chú"
                          title="Sửa ghi chú"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                        {selectable ? (
                          <button
                            type="button"
                            onClick={() => onRetireSingle(row)}
                            aria-label="Hủy khỏi kho"
                            title="Hủy khỏi kho"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <ArchiveX className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Chỉ xem</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 md:hidden">
        {canManage && inStockCount > 0 ? (
          <div className="flex items-center justify-between bg-slate-50/70 px-3.5 py-2 text-[12px] text-slate-600">
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={allInStockSelected}
                onChange={onToggleSelectAll}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Chọn tất cả ({inStockCount} Key trong kho)</span>
            </label>
          </div>
        ) : null}
        {items.map((row) => {
          const selectable = row.item.poolStatus === "in_stock";
          const isSelected = selectedIds.has(row.item.id);
          return (
            <div
              key={row.item.id}
              className={`space-y-2 p-3.5 tabular-nums ${isSelected ? "bg-brand-50/40" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  {canManage && selectable ? (
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${row.item.keyCode}`}
                      checked={isSelected}
                      onChange={() => onToggleSelectRow(row.item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="break-all text-[13px] font-semibold text-slate-900">
                      {row.item.keyCode}
                    </div>
                    <div className="text-[12px] text-slate-600">{row.productName}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASS[row.item.poolStatus]}`}
                >
                  {KEY_POOL_STATUS_LABELS[row.item.poolStatus]}
                </span>
              </div>
              <div className="text-[12px] text-slate-500">
                {row.item.version ? `v${row.item.version}` : "—"}
                {row.item.licenseTypeLabel ? ` · ${row.item.licenseTypeLabel}` : ""} · Nhập{" "}
                {formatPoolDate(row.item.createdAt)}
              </div>
              {row.item.note ? (
                <div className="text-[12px] text-slate-500">{row.item.note}</div>
              ) : null}
              {canManage ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {vendorApiEnabled && selectable && row.expiryMode === "vendor_api" ? (
                    <button
                      type="button"
                      onClick={() => onCheckVendor(row)}
                      disabled={checkingPoolId !== null}
                      className="btn-secondary-cic h-8 px-2.5 text-[12px]"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${checkingPoolId === row.item.id ? "animate-spin" : ""}`}
                        strokeWidth={1.75}
                      />
                      <span>Kiểm tra hãng</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onEditNote(row)}
                    className="btn-secondary-cic h-8 px-2.5 text-[12px]"
                  >
                    Sửa ghi chú
                  </button>
                  {selectable ? (
                    <button
                      type="button"
                      onClick={() => onRetireSingle(row)}
                      className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-[12px] font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Hủy khỏi kho
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}

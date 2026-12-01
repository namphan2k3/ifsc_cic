"use client";

import * as React from "react";
import { ArchiveX, KeyRound, PackageCheck } from "lucide-react";
import {
  KEY_POOL_STATUS_LABELS,
  type KeyPoolListItem,
} from "@/features/key-pool/schema";

interface KeyPoolKpiStripProps {
  items: KeyPoolListItem[];
  productCount: number;
}

export function formatPoolDate(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function downloadKeyPoolCsv(rows: KeyPoolListItem[]): void {
  const headers = [
    "Mã License Key",
    "Mã Sản phẩm",
    "Tên Sản phẩm",
    "Phiên bản",
    "Kiểu License",
    "Trạng thái Kho",
    "Người nhập",
    "Ngày nhập",
    "Ghi chú",
  ];
  const body = rows.map((row) => [
    row.item.keyCode,
    row.productCode,
    row.productName,
    row.item.version ?? "",
    row.item.licenseTypeLabel ?? "",
    KEY_POOL_STATUS_LABELS[row.item.poolStatus],
    row.item.importedBy ?? "",
    formatPoolDate(row.item.createdAt),
    row.item.note ?? "",
  ]);
  const csv =
    "\uFEFF" +
    [headers, ...body].map((r) => r.map(escapeCsvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cic-kho-key-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function KeyPoolKpiStrip({ items, productCount }: KeyPoolKpiStripProps) {
  const stats = React.useMemo(() => {
    let inStock = 0;
    let allocated = 0;
    let retired = 0;
    const byProduct = new Map<string, number>();

    for (const row of items) {
      if (row.item.poolStatus === "in_stock") {
        inStock += 1;
        byProduct.set(row.productCode, (byProduct.get(row.productCode) ?? 0) + 1);
      } else if (row.item.poolStatus === "allocated") {
        allocated += 1;
      } else {
        retired += 1;
      }
    }

    const topBreakdown = Array.from(byProduct.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([code, count]) => `${code}: ${count}`)
      .join(" · ");

    return {
      total: items.length,
      inStock,
      allocated,
      retired,
      topBreakdown: topBreakdown || "Chưa có tồn kho",
    };
  }, [items]);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Trong kho sẵn sàng</span>
          <KeyRound className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {stats.inStock}
        </div>
        <div className="mt-1 truncate text-[12px] text-emerald-700">
          {stats.topBreakdown}
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Đã xuất cấp (FIFO)</span>
          <PackageCheck className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {stats.allocated}
        </div>
        <div className="mt-1 text-[12px] text-slate-500">Đã gắn cho khách hàng</div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Đã hủy khỏi kho</span>
          <ArchiveX className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {stats.retired}
        </div>
        <div className="mt-1 text-[12px] text-slate-500">
          Được phép nhập lại nếu nhầm SKU
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Tổng mã đã nạp
        </div>
        <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
          {stats.total}
        </div>
        <div className="mt-1 text-[12px] text-slate-500">
          {productCount} dòng sản phẩm
        </div>
      </div>
    </div>
  );
}

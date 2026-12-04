"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  FileCheck2,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Zap,
} from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  CONTRACT_STATUS_LABELS,
  type ContractListItem,
  type ContractStatus,
} from "@/features/contracts/schema";
import type { Customer } from "@/features/customers/schema";
import type { Product } from "@/features/products/schema";
import { ContractDrawer } from "./contract-drawer";

interface AdminContractsClientProps {
  initialContracts: ContractListItem[];
  customers: Customer[];
  products: Product[];
  canManage: boolean;
}

const STATUS_BADGE_CLASS: Record<ContractStatus, string> = {
  draft: "bg-slate-100 text-slate-600",
  active: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-rose-50 text-rose-700",
};

function formatDate(iso: string | null): string {
  if (!iso) return "Chưa rõ ngày ký";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function AdminContractsClient({
  initialContracts,
  customers,
  products,
  canManage,
}: AdminContractsClientProps) {
  const [contracts, setContracts] = React.useState<ContractListItem[]>(initialContracts);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<ContractStatus | "all">("all");
  const [yearFilter, setYearFilter] = React.useState("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ContractListItem | null>(null);

  const years = React.useMemo(() => {
    const set = new Set<string>();
    for (const c of contracts) {
      if (c.contract.signedDate) set.add(c.contract.signedDate.slice(0, 4));
    }
    return Array.from(set).sort().reverse();
  }, [contracts]);

  const filteredContracts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((item) => {
      if (statusFilter !== "all" && item.contract.contractStatus !== statusFilter) {
        return false;
      }
      if (
        yearFilter !== "all" &&
        !(item.contract.signedDate?.startsWith(yearFilter) ?? false)
      ) {
        return false;
      }
      if (q) {
        const hitItem = item.contract.items.some((i) =>
          i.productNameSnapshot.toLowerCase().includes(q),
        );
        const hit =
          item.contract.contractCode.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          item.taxCode.toLowerCase().includes(q) ||
          (item.contract.saleOwnerName?.toLowerCase().includes(q) ?? false) ||
          hitItem;
        if (!hit) return false;
      }
      return true;
    });
  }, [contracts, search, statusFilter, yearFilter]);

  const pagination = usePagination(filteredContracts, { defaultPageSize: 20 });

  function handleSaved(saved: ContractListItem, isNew: boolean) {
    setContracts((prev) =>
      isNew
        ? [saved, ...prev]
        : prev.map((row) => (row.contract.id === saved.contract.id ? saved : row)),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Hợp đồng / Đợt cấp Key</span>
          <InfoTooltip content="Quản lý từng đợt bàn giao bản quyền, theo dõi tiến độ cấp Key theo từng dòng sản phẩm và lưu Email Sale phụ trách nhận nhắc gia hạn." />
        </h1>
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setDrawerOpen(true);
            }}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Tạo hợp đồng / đợt cấp</span>
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 px-4 py-3">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm số HĐ, khách hàng, Sale..."
                className="input-cic !h-9 !pl-8 text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ContractStatus | "all")
              }
              aria-label="Lọc trạng thái hợp đồng"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((k) => (
                <option key={k} value={k}>
                  {CONTRACT_STATUS_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Lọc theo năm ký"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả năm</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị {filteredContracts.length} / {contracts.length} hợp đồng
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-600">
                  Số Hợp đồng / Sản phẩm
                </th>
                <th className="cic-grid-th text-left text-slate-600">Khách hàng</th>
                <th className="cic-grid-th w-36 text-left text-slate-600">
                  Tiến độ cấp Key
                </th>
                <th className="cic-grid-th w-44 text-left text-slate-600">
                  Sale phụ trách
                </th>
                <th className="cic-grid-th w-28 text-left text-slate-600">Trạng thái</th>
                <th className="cic-grid-th w-[130px] !px-2.5 text-right text-slate-600">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Không có hợp đồng nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((item) => {
                  const pct =
                    item.totalQuantity > 0
                      ? Math.min(100, Math.round((item.totalIssued / item.totalQuantity) * 100))
                      : 0;
                  const firstProduct =
                    item.contract.items[0]?.productNameSnapshot ?? "Chưa có dòng sản phẩm";
                  const extraCount = item.contract.items.length - 1;
                  const productLine = `${formatDate(item.contract.signedDate)} · ${firstProduct}${extraCount > 0 ? ` (+${extraCount})` : ""}`;
                  return (
                    <tr key={item.contract.id}>
                      <td className="cic-grid-cell">
                        <div
                          title={item.contract.contractCode}
                          className="truncate font-semibold text-slate-900 tabular-nums"
                        >
                          {item.contract.contractCode}
                        </div>
                        <div
                          title={productLine}
                          className="mt-0.5 truncate text-[11.5px] text-slate-500"
                        >
                          {productLine}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div
                          title={item.companyName}
                          className="truncate font-medium text-slate-800"
                        >
                          {item.companyName}
                        </div>
                        <div className="mt-0.5 truncate text-[11.5px] text-slate-500 tabular-nums">
                          MST: {item.taxCode}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                          <span
                            className={
                              item.hasOverIssuedItem
                                ? "inline-flex items-center gap-1 font-bold text-amber-700"
                                : pct >= 100
                                  ? "font-bold text-emerald-700"
                                  : "font-bold text-brand-600"
                            }
                          >
                            {item.hasOverIssuedItem ? (
                              <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                            ) : null}
                            {item.totalIssued} / {item.totalQuantity} Key
                          </span>
                          <span className="text-slate-400">{pct}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={
                              item.hasOverIssuedItem
                                ? "h-full rounded-full bg-amber-500"
                                : pct >= 100
                                  ? "h-full rounded-full bg-emerald-500"
                                  : "h-full rounded-full bg-brand-500"
                            }
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div
                          title={item.contract.saleOwnerName ?? undefined}
                          className="truncate font-medium text-slate-800"
                        >
                          {item.contract.saleOwnerName ?? "—"}
                        </div>
                        <div
                          title={item.contract.saleOwnerEmail ?? undefined}
                          className="mt-0.5 truncate text-[11.5px] text-slate-500"
                        >
                          {item.contract.saleOwnerEmail ?? "Chưa gắn email"}
                        </div>
                      </td>
                      <td className="cic-grid-cell whitespace-nowrap">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[item.contract.contractStatus]}`}
                        >
                          {CONTRACT_STATUS_LABELS[item.contract.contractStatus]}
                        </span>
                      </td>
                      <td className="cic-grid-cell !px-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          {canManage && item.contract.contractStatus !== "cancelled" ? (
                            <Link
                              href={`/admin/customer-keys?quickHandover=1&contractId=${item.contract.id}`}
                              data-testid={`assign-contract-keys-${item.contract.contractCode}`}
                              aria-label="Nhập & Gán Key trực tiếp cho hợp đồng này"
                              title="Nhập & Gán Key trực tiếp cho hợp đồng này"
                              className="inline-flex h-7 w-[26px] items-center justify-center rounded-md bg-brand-50 text-brand-600 transition-colors hover:bg-brand-100 hover:text-brand-700"
                            >
                              <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                            </Link>
                          ) : null}
                          <Link
                            href={`/admin/customer-keys?contractId=${item.contract.id}`}
                            aria-label="Xem danh sách Key thuộc hợp đồng"
                            title="Xem danh sách Key thuộc hợp đồng"
                            className="inline-flex h-7 w-[26px] items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                          >
                            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </Link>
                          <Link
                            href={`/admin/handover-docs?contractId=${item.contract.id}`}
                            aria-label="Biên bản bàn giao NĐ30"
                            title="Biên bản bàn giao NĐ30"
                            className="inline-flex h-7 w-[26px] items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </Link>
                          {canManage ? (
                            <button
                              type="button"
                              aria-label="Chỉnh sửa hợp đồng"
                              title="Chỉnh sửa hợp đồng"
                              onClick={() => {
                                setEditingItem(item);
                                setDrawerOpen(true);
                              }}
                              className="inline-flex h-7 w-[26px] items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredContracts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Không có hợp đồng nào phù hợp bộ lọc.
            </div>
          ) : (
            pagination.pageItems.map((item) => {
              const pct =
                item.totalQuantity > 0
                  ? Math.min(100, Math.round((item.totalIssued / item.totalQuantity) * 100))
                  : 0;
              return (
                <div key={item.contract.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-slate-900 tabular-nums">
                        {item.contract.contractCode}
                      </div>
                      <div className="truncate text-[11.5px] text-slate-500">
                        {item.companyName}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_BADGE_CLASS[item.contract.contractStatus]}`}
                    >
                      {CONTRACT_STATUS_LABELS[item.contract.contractStatus]}
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div className="mb-1 flex items-center justify-between tabular-nums">
                      <span className="font-bold text-brand-600">
                        {item.totalIssued} / {item.totalQuantity} Key
                      </span>
                      <span className="text-slate-400">{pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {canManage ? (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {item.contract.contractStatus !== "cancelled" ? (
                        <Link
                          href={`/admin/customer-keys?quickHandover=1&contractId=${item.contract.id}`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white"
                        >
                          <Zap className="h-3.5 w-3.5" strokeWidth={2} />
                          <span>Nhập &amp; Gán Key</span>
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setDrawerOpen(true);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-bold text-brand-700"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Chỉnh sửa</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
        <CicPagination {...pagination.controlsProps} itemLabel="hợp đồng" />
      </div>

      <ContractDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingItem={editingItem}
        customers={customers}
        products={products}
        onSaved={handleSaved}
      />
    </div>
  );
}

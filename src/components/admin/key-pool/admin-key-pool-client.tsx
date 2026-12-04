"use client";

import * as React from "react";
import { ClipboardPaste, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import type { KeyPoolListItem, KeyPoolStatus } from "@/features/key-pool/schema";
import type { Product } from "@/features/products/schema";
import { KeyPoolSmartPasteDrawer } from "./key-pool-smart-paste-drawer";
import { KeyPoolNoteDrawer } from "./key-pool-note-drawer";
import { KeyPoolBulkBar } from "./key-pool-bulk-bar";
import { KeyPoolBulkUpdateDrawer } from "./key-pool-bulk-update-drawer";
import { KeyPoolTable } from "./key-pool-table";
import { downloadKeyPoolCsv, KeyPoolKpiStrip } from "./key-pool-kpi-strip";

interface AdminKeyPoolClientProps {
  initialItems: KeyPoolListItem[];
  products: Product[];
  licenseTypeOptions: string[];
  canManage: boolean;
  vendorApiEnabled?: boolean;
  initialStatusFilter?: KeyPoolStatus | "all";
}

export function AdminKeyPoolClient({
  initialItems,
  products,
  licenseTypeOptions,
  canManage,
  vendorApiEnabled = true,
  initialStatusFilter = "all",
}: AdminKeyPoolClientProps) {
  const [items, setItems] = React.useState<KeyPoolListItem[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [productFilter, setProductFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<KeyPoolStatus | "all">(
    initialStatusFilter,
  );
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [pasteOpen, setPasteOpen] = React.useState(false);
  const [bulkUpdateOpen, setBulkUpdateOpen] = React.useState(false);
  const [bulkRetiring, setBulkRetiring] = React.useState(false);
  const [noteTarget, setNoteTarget] = React.useState<KeyPoolListItem | null>(null);
  const [retireTarget, setRetireTarget] = React.useState<KeyPoolListItem | null>(null);
  const [retiring, setRetiring] = React.useState(false);
  const [checkingPoolId, setCheckingPoolId] = React.useState<string | null>(null);

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((row) => {
      if (productFilter !== "all" && row.item.productId !== productFilter) return false;
      if (statusFilter !== "all" && row.item.poolStatus !== statusFilter) return false;
      if (q) {
        const hit =
          row.item.keyCode.toLowerCase().includes(q) ||
          row.productCode.toLowerCase().includes(q) ||
          row.productName.toLowerCase().includes(q) ||
          (row.item.version?.toLowerCase().includes(q) ?? false) ||
          (row.item.importedBy?.toLowerCase().includes(q) ?? false) ||
          (row.item.note?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, search, productFilter, statusFilter]);

  const pagination = usePagination(filteredItems, { defaultPageSize: 20 });

  const filteredInStockIds = React.useMemo(
    () => filteredItems.filter((r) => r.item.poolStatus === "in_stock").map((r) => r.item.id),
    [filteredItems],
  );

  const pageInStockIds = React.useMemo(
    () => pagination.pageItems.filter((r) => r.item.poolStatus === "in_stock").map((r) => r.item.id),
    [pagination.pageItems],
  );

  // Drop selections that are no longer visible or no longer in_stock
  const activeSelectedIds = React.useMemo(() => {
    const allowed = new Set(filteredInStockIds);
    const next = new Set<string>();
    for (const id of Array.from(selectedIds)) {
      if (allowed.has(id)) next.add(id);
    }
    return next;
  }, [selectedIds, filteredInStockIds]);

  const allPageInStockSelected =
    pageInStockIds.length > 0 && pageInStockIds.every((id) => activeSelectedIds.has(id));
  const somePageInStockSelected = pageInStockIds.some((id) => activeSelectedIds.has(id));

  function handleToggleSelectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageInStockSelected) {
        for (const id of pageInStockIds) next.delete(id);
      } else {
        for (const id of pageInStockIds) next.add(id);
      }
      return next;
    });
  }

  function handleToggleSelectRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCheckPoolVendor(row: KeyPoolListItem) {
    if (checkingPoolId) return;
    setCheckingPoolId(row.item.id);
    try {
      const res = await fetch(`/api/admin/key-pool/${row.item.id}/check-vendor`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: {
          poolItem: KeyPoolListItem;
          ok: boolean;
          vendorStatus: string | null;
          errorMessage: string | null;
          latencyMs: number;
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể kiểm tra Key trong kho qua OpenAPI hãng.");
        return;
      }
      setItems((prev) =>
        prev.map((r) => (r.item.id === json.data!.poolItem.item.id ? json.data!.poolItem : r)),
      );
      if (json.data.ok) {
        toast.success(
          `Đã kiểm tra hãng (${json.data.latencyMs}ms): Trạng thái ${json.data.vendorStatus === "initialized" ? "Chưa kích hoạt (sẵn sàng)" : json.data.vendorStatus === "activated" ? "Đã kích hoạt" : "Hết hạn"}.`,
        );
      } else {
        toast.error(json.data.errorMessage ?? "OpenAPI hãng phản hồi lỗi.");
      }
    } catch {
      toast.error("Lỗi kết nối khi kiểm tra Key qua OpenAPI hãng.");
    } finally {
      setCheckingPoolId(null);
    }
  }

  function handleExportCsv() {
    downloadKeyPoolCsv(filteredItems);
    toast.success(`Đã xuất ${filteredItems.length} dòng Kho Key ra Excel/CSV.`);
  }

  async function handleCopyKey(keyCode: string) {
    try {
      await navigator.clipboard.writeText(keyCode);
      toast.success("Đã sao chép mã License Key.");
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  }

  async function handleConfirmRetire() {
    if (!retireTarget) return;
    setRetiring(true);
    try {
      const res = await fetch(`/api/admin/key-pool/${retireTarget.item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retire" }),
      });
      const json = (await res.json()) as { data?: KeyPoolListItem; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể hủy Key khỏi kho.");
        return;
      }
      const updated = json.data;
      setItems((prev) => prev.map((r) => (r.item.id === updated.item.id ? updated : r)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(updated.item.id);
        return next;
      });
      toast.success("Đã chuyển Key sang trạng thái Đã hủy kho.");
      setRetireTarget(null);
    } catch {
      toast.error("Lỗi kết nối khi hủy Key khỏi kho.");
    } finally {
      setRetiring(false);
    }
  }

  async function handleConfirmBulkRetire(reason: string) {
    const ids = Array.from(activeSelectedIds);
    if (ids.length === 0) return;
    setBulkRetiring(true);
    try {
      const res = await fetch("/api/admin/key-pool/bulk-retire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, reason: reason || null }),
      });
      const json = (await res.json()) as {
        data?: { retiredCount: number; items: KeyPoolListItem[] };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể hủy hàng loạt Key khỏi kho.");
        return;
      }
      const updatedMap = new Map(json.data.items.map((r) => [r.item.id, r]));
      setItems((prev) => prev.map((r) => updatedMap.get(r.item.id) ?? r));
      setSelectedIds(new Set());
      toast.success(`Đã hủy ${json.data.retiredCount} Key khỏi Kho dự trữ.`);
    } catch {
      toast.error("Lỗi kết nối khi hủy hàng loạt Key khỏi kho.");
    } finally {
      setBulkRetiring(false);
    }
  }

  function handleBulkUpdated(updatedItems: KeyPoolListItem[]) {
    const updatedMap = new Map(updatedItems.map((r) => [r.item.id, r]));
    setItems((prev) => prev.map((r) => updatedMap.get(r.item.id) ?? r));
    setSelectedIds(new Set());
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Kho dữ liệu Keys</span>
          <InfoTooltip content="Nhập dự trữ mã License Key theo sản phẩm/phiên bản qua Smart Paste hoặc tệp Excel/CSV 2 bước, hỗ trợ sửa/hủy hàng loạt và xuất cấp tự động FIFO." />
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Xuất Excel</span>
          </button>
          {canManage ? (
            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Dán lô Key (Smart Paste)</span>
            </button>
          ) : null}
        </div>
      </div>

      <KeyPoolKpiStrip items={items} productCount={products.length} />

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 p-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã Key, sản phẩm, phiên bản, ghi chú..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo sản phẩm"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="input-cic w-full sm:w-56"
          >
            <option value="all">Tất cả sản phẩm</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc theo trạng thái kho"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as KeyPoolStatus | "all")}
            className="input-cic w-full sm:w-44"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="in_stock">Trong kho</option>
            <option value="allocated">Đã xuất cấp</option>
            <option value="retired">Đã hủy kho</option>
          </select>
        </div>

        {canManage ? (
          <KeyPoolBulkBar
            selectedCount={activeSelectedIds.size}
            retiring={bulkRetiring}
            onOpenBulkUpdate={() => setBulkUpdateOpen(true)}
            onConfirmBulkRetire={handleConfirmBulkRetire}
            onClearSelection={() => setSelectedIds(new Set())}
          />
        ) : null}

        <KeyPoolTable
          items={pagination.pageItems}
          canManage={canManage}
          vendorApiEnabled={vendorApiEnabled}
          checkingPoolId={checkingPoolId}
          selectedIds={activeSelectedIds}
          allInStockSelected={allPageInStockSelected}
          someInStockSelected={somePageInStockSelected}
          inStockCount={pageInStockIds.length}
          onToggleSelectAll={handleToggleSelectAll}
          onToggleSelectRow={handleToggleSelectRow}
          onCopyKey={(code) => void handleCopyKey(code)}
          onCheckVendor={(row) => void handleCheckPoolVendor(row)}
          onEditNote={setNoteTarget}
          onRetireSingle={setRetireTarget}
        />
        <CicPagination {...pagination.controlsProps} itemLabel="Key trong kho" />
      </div>

      <KeyPoolSmartPasteDrawer
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        products={products}
        licenseTypeOptions={licenseTypeOptions}
        onCommitted={(inserted) => setItems((prev) => [...inserted, ...prev])}
      />

      <KeyPoolBulkUpdateDrawer
        open={bulkUpdateOpen}
        onOpenChange={setBulkUpdateOpen}
        selectedIds={Array.from(activeSelectedIds)}
        products={products}
        licenseTypeOptions={licenseTypeOptions}
        onUpdated={handleBulkUpdated}
      />

      <KeyPoolNoteDrawer
        open={noteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setNoteTarget(null);
        }}
        target={noteTarget}
        onSaved={(updated) =>
          setItems((prev) => prev.map((r) => (r.item.id === updated.item.id ? updated : r)))
        }
      />

      <ConfirmDialog
        open={retireTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRetireTarget(null);
        }}
        variant="danger"
        title="Hủy Key khỏi Kho dự trữ?"
        description={
          retireTarget
            ? `Mã Key "${retireTarget.item.keyCode}" sẽ chuyển sang trạng thái Đã hủy kho và không được rút tự động theo FIFO nữa. Nếu nhập nhầm sản phẩm, bạn vẫn có thể dán lại mã này vào đúng sản phẩm sau khi hủy.`
            : ""
        }
        confirmLabel="Xác nhận hủy khỏi kho"
        loading={retiring}
        onConfirm={handleConfirmRetire}
      />
    </div>
  );
}

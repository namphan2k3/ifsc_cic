"use client";

import * as React from "react";
import {
  ArchiveX,
  ClipboardPaste,
  Copy,
  Download,
  Pencil,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  KEY_POOL_STATUS_LABELS,
  type KeyPoolListItem,
  type KeyPoolStatus,
} from "@/features/key-pool/schema";
import type { Product } from "@/features/products/schema";
import { KeyPoolSmartPasteDrawer } from "./key-pool-smart-paste-drawer";
import { KeyPoolNoteDrawer } from "./key-pool-note-drawer";
import {
  downloadKeyPoolCsv,
  formatPoolDate,
  KeyPoolKpiStrip,
} from "./key-pool-kpi-strip";

interface AdminKeyPoolClientProps {
  initialItems: KeyPoolListItem[];
  products: Product[];
  licenseTypeOptions: string[];
  canManage: boolean;
  vendorApiEnabled?: boolean;
  initialStatusFilter?: KeyPoolStatus | "all";
}

const STATUS_BADGE_CLASS: Record<KeyPoolStatus, string> = {
  in_stock: "bg-emerald-50 text-emerald-700",
  allocated: "bg-slate-100 text-slate-600",
  retired: "bg-rose-50 text-rose-700",
};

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
  const [pasteOpen, setPasteOpen] = React.useState(false);
  const [noteTarget, setNoteTarget] = React.useState<KeyPoolListItem | null>(null);
  const [retireTarget, setRetireTarget] = React.useState<KeyPoolListItem | null>(null);
  const [retiring, setRetiring] = React.useState(false);
  const [checkingPoolId, setCheckingPoolId] = React.useState<string | null>(null);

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

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((row) => {
      if (productFilter !== "all" && row.item.productId !== productFilter) {
        return false;
      }
      if (statusFilter !== "all" && row.item.poolStatus !== statusFilter) {
        return false;
      }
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
      toast.success("Đã chuyển Key sang trạng thái Đã hủy kho.");
      setRetireTarget(null);
    } catch {
      toast.error("Lỗi kết nối khi hủy Key khỏi kho.");
    } finally {
      setRetiring(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Kho dữ liệu Keys</span>
          <InfoTooltip content="Nhập dự trữ mã License Key theo sản phẩm/phiên bản qua Smart Paste 2 bước và sẵn sàng xuất cấp tự động theo thứ tự FIFO." />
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

        {filteredItems.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-slate-500">
            Không có mã License Key nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th">Mã License Key</th>
                    <th className="cic-grid-th">Sản phẩm / Phiên bản</th>
                    <th className="cic-grid-th">Trạng thái Kho</th>
                    <th className="cic-grid-th">Nhập kho &amp; Ghi chú</th>
                    <th className="cic-grid-th w-[110px] text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {filteredItems.map((row) => (
                    <tr key={row.item.id} className="hover:bg-slate-50/70">
                      <td className="cic-grid-cell">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {row.item.keyCode}
                          </span>
                          {!row.isMasked ? (
                            <button
                              type="button"
                              onClick={() => handleCopyKey(row.item.keyCode)}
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
                            row.item.poolStatus === "in_stock" &&
                            row.expiryMode === "vendor_api" ? (
                              <button
                                type="button"
                                onClick={() => void handleCheckPoolVendor(row)}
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
                              onClick={() => setNoteTarget(row)}
                              aria-label="Sửa ghi chú"
                              title="Sửa ghi chú"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                            {row.item.poolStatus === "in_stock" ? (
                              <button
                                type="button"
                                onClick={() => setRetireTarget(row)}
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
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {filteredItems.map((row) => (
                <div key={row.item.id} className="space-y-2 p-3.5 tabular-nums">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="break-all text-[13px] font-semibold text-slate-900">
                        {row.item.keyCode}
                      </div>
                      <div className="text-[12px] text-slate-600">{row.productName}</div>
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
                      {vendorApiEnabled &&
                      row.item.poolStatus === "in_stock" &&
                      row.expiryMode === "vendor_api" ? (
                        <button
                          type="button"
                          onClick={() => void handleCheckPoolVendor(row)}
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
                        onClick={() => setNoteTarget(row)}
                        className="btn-secondary-cic h-8 px-2.5 text-[12px]"
                      >
                        Sửa ghi chú
                      </button>
                      {row.item.poolStatus === "in_stock" ? (
                        <button
                          type="button"
                          onClick={() => setRetireTarget(row)}
                          className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-[12px] font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Hủy khỏi kho
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <KeyPoolSmartPasteDrawer
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        products={products}
        licenseTypeOptions={licenseTypeOptions}
        onCommitted={(inserted) => setItems((prev) => [...inserted, ...prev])}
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

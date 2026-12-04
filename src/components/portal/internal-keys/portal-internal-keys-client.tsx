"use client";

import * as React from "react";
import {
  AlertTriangle,
  Download,
  Pencil,
  PencilLine,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import {
  USAGE_STATUS_LABELS,
  type LicenseUsageStatus,
} from "@/features/license-keys/schema";
import type { PortalInternalKeyItem } from "@/features/portal-internal-keys/schema";
import {
  downloadInternalKeysCsv,
  formatInternalDate,
  PORTAL_LEGAL_STATUS_BADGE,
  PORTAL_LEGAL_STATUS_LABELS,
  resolvePortalLegalStatus,
} from "./portal-internal-keys-helpers";
import { PortalInternalKeysRow } from "./portal-internal-keys-row";
import { PortalInternalKeyDrawer } from "./portal-internal-key-drawer";
import { PortalInternalKeysImportDrawer } from "./portal-internal-keys-import-drawer";

interface PortalInternalKeysClientProps {
  customerId: string;
  companyName: string;
  initialItems: PortalInternalKeyItem[];
  quotaLimit: number;
}

export function PortalInternalKeysClient({
  customerId,
  companyName,
  initialItems,
  quotaLimit,
}: PortalInternalKeysClientProps) {
  const [items, setItems] = React.useState<PortalInternalKeyItem[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [usageFilter, setUsageFilter] = React.useState<LicenseUsageStatus | "all">(
    "all",
  );
  const [inlineMode, setInlineMode] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingTarget, setEditingTarget] =
    React.useState<PortalInternalKeyItem | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<PortalInternalKeyItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const legal = resolvePortalLegalStatus(item.effectiveStatus);
      if (statusFilter !== "all" && legal !== statusFilter) return false;
      if (usageFilter !== "all" && item.usageStatus !== usageFilter) return false;
      if (q) {
        const hit =
          item.customProductName.toLowerCase().includes(q) ||
          item.keyCode.toLowerCase().includes(q) ||
          (item.customVendorName?.toLowerCase().includes(q) ?? false) ||
          (item.pcName?.toLowerCase().includes(q) ?? false) ||
          (item.macAddress?.toLowerCase().includes(q) ?? false) ||
          (item.endUserName?.toLowerCase().includes(q) ?? false) ||
          (item.department?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, search, statusFilter, usageFilter]);

  const pagination = usePagination(filtered, { defaultPageSize: 20 });

  function handleSaved(saved: PortalInternalKeyItem, isNew: boolean) {
    setItems((prev) =>
      isNew ? [saved, ...prev] : prev.map((k) => (k.id === saved.id ? saved : k)),
    );
  }

  function handleUpdatedInline(updated: PortalInternalKeyItem) {
    setItems((prev) => prev.map((k) => (k.id === updated.id ? updated : k)));
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/internal-keys/${deleteTarget.id}`,
        customerId,
        { method: "DELETE" },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể xóa bản ghi.");
        }
        return;
      }
      setItems((prev) => prev.filter((k) => k.id !== deleteTarget.id));
      toast.success(`Đã xóa "${deleteTarget.customProductName}".`);
      setDeleteTarget(null);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi xóa bản ghi.");
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    if (filtered.length === 0) {
      toast.warning("Không có dữ liệu phù hợp bộ lọc hiện tại để xuất.");
      return;
    }
    downloadInternalKeysCsv(filtered, companyName);
    toast.success(`Đã xuất ${filtered.length} phần mềm tự quản lý ra file CSV.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
            <span>Phần mềm tự quản lý</span>
            <InfoTooltip content="Nơi lưu trữ tập trung các phần mềm đơn vị tự mua ngoài CIC (Windows, Office, AutoCAD, Adobe...). Hỗ trợ trùng mã Volume Key / MAK cho nhiều máy và giới hạn tối đa 3.000 bản ghi/đơn vị." />
          </h1>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-slate-600 tabular-nums">
            {items.length.toLocaleString("vi-VN")} / {quotaLimit.toLocaleString("vi-VN")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInlineMode((v) => !v)}
            className={`hidden h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-semibold transition-colors md:inline-flex ${
              inlineMode
                ? "border-brand-300 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <PencilLine className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>
              {inlineMode ? "Sửa nhanh trên bảng: Đang bật" : "Sửa nhanh trên bảng"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Nhập Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Xuất Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTarget(null);
              setDrawerOpen(true);
            }}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Thêm phần mềm</span>
          </button>
        </div>
      </div>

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
              placeholder="Tìm tên phần mềm, mã Key, nhà cung cấp, tên máy, người dùng..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo thời hạn"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-cic w-full sm:w-44"
          >
            <option value="all">Mọi thời hạn</option>
            <option value="valid">Đang hiệu lực</option>
            <option value="expiring_soon">Sắp hết hạn</option>
            <option value="expired">Đã hết hạn</option>
          </select>
          <select
            aria-label="Lọc theo phân bổ máy"
            value={usageFilter}
            onChange={(e) =>
              setUsageFilter(e.target.value as LicenseUsageStatus | "all")
            }
            className="input-cic w-full sm:w-44"
          >
            <option value="all">Mọi phân bổ máy</option>
            <option value="unused">Chưa gán máy</option>
            <option value="in_use">Đã gán máy</option>
            <option value="maintenance">Bảo trì / Đổi máy</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-slate-500">
            Chưa có phần mềm tự quản lý nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th">Phần mềm &amp; Mã Key</th>
                    <th className="cic-grid-th">Hạn dùng</th>
                    <th className="cic-grid-th">Trạng thái máy</th>
                    <th className="cic-grid-th">Tên máy PC</th>
                    <th className="cic-grid-th">Địa chỉ MAC</th>
                    <th className="cic-grid-th">Người dùng &amp; Phòng ban</th>
                    <th className="cic-grid-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body">
                  {pagination.pageItems.map((item) => (
                    <PortalInternalKeysRow
                      key={item.id}
                      item={item}
                      customerId={customerId}
                      inlineMode={inlineMode}
                      onUpdated={handleUpdatedInline}
                      onEdit={(t) => {
                        setEditingTarget(t);
                        setDrawerOpen(true);
                      }}
                      onDelete={(t) => setDeleteTarget(t)}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {pagination.pageItems.map((item) => {
                const legal = resolvePortalLegalStatus(item.effectiveStatus);
                return (
                  <div key={item.id} className="space-y-2 p-3.5 tabular-nums">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-semibold text-slate-900">
                          <span>{item.customProductName}</span>
                          {item.hasSoftDuplicateWarning ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3" />
                              <span>Trùng mềm</span>
                            </span>
                          ) : null}
                        </div>
                        <div className="break-all text-[12px] text-slate-600">
                          {item.keyCode}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${PORTAL_LEGAL_STATUS_BADGE[legal]}`}
                      >
                        {PORTAL_LEGAL_STATUS_LABELS[legal]}
                      </span>
                    </div>
                    <div className="text-[12px] text-slate-500">
                      Hạn: {formatInternalDate(item.expiredAt)} ·{" "}
                      {USAGE_STATUS_LABELS[item.usageStatus]}
                    </div>
                    {item.pcName || item.endUserName ? (
                      <div className="text-[12px] text-slate-700">
                        {[item.pcName, item.endUserName, item.department]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    ) : null}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTarget(item);
                          setDrawerOpen(true);
                        }}
                        className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-3 text-[12px]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-3 text-[12px] text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <CicPagination {...pagination.controlsProps} itemLabel="phần mềm" />
          </>
        )}
      </div>

      <PortalInternalKeyDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        customerId={customerId}
        target={editingTarget}
        onSaved={handleSaved}
      />

      <PortalInternalKeysImportDrawer
        open={importOpen}
        onOpenChange={setImportOpen}
        customerId={customerId}
        onCommitted={(allItems) => setItems(allItems)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteTarget(null);
        }}
        title="Xóa bản ghi phần mềm tự quản lý"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa "${deleteTarget.customProductName}" (${deleteTarget.keyCode}) khỏi danh sách tự quản lý? Thao tác này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa bản ghi"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

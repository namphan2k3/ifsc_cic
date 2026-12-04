"use client";

import * as React from "react";
import {
  Download,
  Link2,
  PencilLine,
  Search,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import type { LicenseUsageStatus } from "@/features/license-keys/schema";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";
import {
  downloadPortalCicKeysCsv,
  resolvePortalLegalStatus,
} from "./portal-cic-keys-helpers";
import { PortalCicKeysInlineRow } from "./portal-cic-keys-inline-row";
import { PortalCicKeysMobileCards } from "./portal-cic-keys-mobile-cards";
import { PortalCicKeyDetailDrawer } from "./portal-cic-key-detail-drawer";
import { PortalCicKeysImportDrawer } from "./portal-cic-keys-import-drawer";
import { PortalCheckinLinkDrawer } from "./portal-checkin-link-drawer";

interface PortalCicKeysClientProps {
  customerId: string;
  companyName: string;
  initialKeys: PortalCicKeyItem[];
  useShortPortalPaths: boolean;
  initialUnassignedOnly?: boolean;
  initialStatusFilter?: string;
  initialFocusKeyId?: string | null;
  initialCheckinKeyId?: string | null;
}

export function PortalCicKeysClient({
  customerId,
  companyName,
  initialKeys,
  useShortPortalPaths,
  initialUnassignedOnly = false,
  initialStatusFilter = "active",
  initialFocusKeyId = null,
  initialCheckinKeyId = null,
}: PortalCicKeysClientProps) {
  const [keys, setKeys] = React.useState<PortalCicKeyItem[]>(initialKeys);
  const [search, setSearch] = React.useState("");
  const [productFilter, setProductFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState(initialStatusFilter);
  const [usageFilter, setUsageFilter] = React.useState<LicenseUsageStatus | "all">(
    initialUnassignedOnly ? "unused" : "all",
  );
  const [inlineMode, setInlineMode] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [checkinTargets, setCheckinTargets] = React.useState<PortalCicKeyItem[]>(() => {
    if (!initialCheckinKeyId) return [];
    const hit = initialKeys.find(
      (k) => k.id === initialCheckinKeyId && !k.isRevokedLocked,
    );
    return hit ? [hit] : [];
  });
  const [detailTarget, setDetailTarget] = React.useState<PortalCicKeyItem | null>(
    () =>
      initialFocusKeyId
        ? initialKeys.find((k) => k.id === initialFocusKeyId) ?? null
        : null,
  );

  const productOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const k of keys) {
      if (k.productId && !map.has(k.productId)) {
        map.set(k.productId, k.productName);
      }
    }
    return Array.from(map.entries());
  }, [keys]);

  const counts = React.useMemo(() => {
    let active = 0;
    let revoked = 0;
    let unassigned = 0;
    for (const k of keys) {
      if (k.effectiveStatus === "revoked") {
        revoked += 1;
      } else {
        active += 1;
        if (!k.pcName || k.usageStatus === "unused") unassigned += 1;
      }
    }
    return { active, revoked, unassigned };
  }, [keys]);

  const filteredKeys = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return keys.filter((item) => {
      // `BR-4.2.1` & `BD-16`: Hide revoked keys by default; filter strictly by 4 legal statuses
      const legalStatus = resolvePortalLegalStatus(item.effectiveStatus);
      if (statusFilter === "active") {
        if (legalStatus === "revoked") return false;
      } else if (statusFilter === "valid" || statusFilter === "activated") {
        if (legalStatus !== "valid") return false;
      } else if (statusFilter !== "all" && legalStatus !== statusFilter) {
        return false;
      }

      if (productFilter !== "all" && item.productId !== productFilter) {
        return false;
      }

      if (usageFilter === "unused") {
        if (item.pcName && item.usageStatus !== "unused") return false;
      } else if (usageFilter !== "all" && item.usageStatus !== usageFilter) {
        return false;
      }

      if (q) {
        const hit =
          item.keyCode.toLowerCase().includes(q) ||
          item.productName.toLowerCase().includes(q) ||
          (item.contractCode?.toLowerCase().includes(q) ?? false) ||
          (item.pcName?.toLowerCase().includes(q) ?? false) ||
          (item.macAddress?.toLowerCase().includes(q) ?? false) ||
          (item.endUserName?.toLowerCase().includes(q) ?? false) ||
          (item.department?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }

      return true;
    });
  }, [keys, search, productFilter, statusFilter, usageFilter]);

  function handleItemUpdated(updated: PortalCicKeyItem) {
    setKeys((prev) => prev.map((k) => (k.id === updated.id ? updated : k)));
  }

  function handleBatchCommitted(updatedItems: PortalCicKeyItem[]) {
    const byId = new Map(updatedItems.map((u) => [u.id, u]));
    setKeys((prev) => prev.map((k) => byId.get(k.id) ?? k));
  }

  function handleToggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const pagination = usePagination(filteredKeys, { defaultPageSize: 20 });

  const selectablePage = React.useMemo(
    () => pagination.pageItems.filter((k) => !k.isRevokedLocked),
    [pagination.pageItems],
  );

  function handleToggleAllSelectable() {
    const allSelected =
      selectablePage.length > 0 && selectablePage.every((k) => selectedIds.has(k.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const k of selectablePage) next.delete(k.id);
      } else {
        for (const k of selectablePage) next.add(k.id);
      }
      return next;
    });
  }

  function handleOpenBatchLinks() {
    const chosen = keys.filter(
      (k) => selectedIds.has(k.id) && !k.isRevokedLocked,
    );
    if (chosen.length === 0) {
      toast.warning("Hãy tick chọn ít nhất 01 bản quyền hiệu lực để tạo liên kết.");
      return;
    }
    setCheckinTargets(chosen);
  }

  function handleLinksChanged(
    updates: Array<{
      keyId: string;
      hasActiveCheckinLink: boolean;
      checkinExpiresAt: string | null;
    }>,
  ) {
    const map = new Map(updates.map((u) => [u.keyId, u]));
    setKeys((prev) =>
      prev.map((k) => {
        const u = map.get(k.id);
        return u
          ? {
              ...k,
              hasActiveCheckinLink: u.hasActiveCheckinLink,
              checkinExpiresAt: u.checkinExpiresAt,
            }
          : k;
      }),
    );
  }

  function handleExportCsv() {
    const exportList = filteredKeys.filter((k) => !k.isRevokedLocked);
    if (exportList.length === 0) {
      toast.warning("Không có bản quyền hiệu lực nào trong bộ lọc hiện tại để xuất.");
      return;
    }
    downloadPortalCicKeysCsv(exportList, companyName);
    toast.success(`Đã xuất ${exportList.length} bản quyền ra file Excel/CSV.`);
  }

  async function handleCopyMobile(item: PortalCicKeyItem) {
    if (item.isRevokedLocked) return;
    try {
      await navigator.clipboard.writeText(item.keyCode);
      toast.success("Đã sao chép mã License Key.");
    } catch {
      toast.error("Không thể sao chép tự động.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Bản quyền CIC cung cấp</span>
          <InfoTooltip content="Thông tin bản quyền gốc do CIC cấp được bảo vệ chỉ đọc. Bạn có thể bật Sửa nhanh trên bảng hoặc Nhập Excel để cập nhật Tên máy, Địa chỉ MAC, Người dùng và Phòng ban." />
        </h1>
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
            onClick={handleOpenBatchLinks}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Link2 className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>
              Tạo link giao máy{selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Nhập Excel phân bổ</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      {/* Filter Bar + Table */}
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
              placeholder="Tìm mã Key, phần mềm, tên máy, địa chỉ MAC, người dùng, phòng ban..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo sản phẩm"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="input-cic w-full sm:w-48"
          >
            <option value="all">Tất cả sản phẩm</option>
            {productOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc theo trạng thái bản quyền"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-cic w-full sm:w-44"
          >
            <option value="active">Tất cả còn dùng ({counts.active})</option>
            <option value="valid">Đang hiệu lực</option>
            <option value="expiring_soon">Sắp hết hạn</option>
            <option value="expired">Đã hết hạn</option>
            <option value="revoked">Đã thu hồi ({counts.revoked})</option>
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
            <option value="unused">Chưa gán máy ({counts.unassigned})</option>
            <option value="in_use">Đã gán máy</option>
            <option value="maintenance">Bảo trì / Đổi máy</option>
          </select>
        </div>

        {filteredKeys.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-slate-500">
            Không có bản quyền nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th w-9">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả bản quyền hiệu lực trên trang này"
                        checked={
                          selectablePage.length > 0 &&
                          selectablePage.every((k) => selectedIds.has(k.id))
                        }
                        onChange={handleToggleAllSelectable}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                    </th>
                    <th className="cic-grid-th">Mã Key &amp; Phần mềm (Chỉ đọc)</th>
                    <th className="cic-grid-th">Hạn dùng</th>
                    <th className="cic-grid-th">Trạng thái máy</th>
                    <th className="cic-grid-th">Tên máy PC</th>
                    <th className="cic-grid-th">Địa chỉ MAC / HostID</th>
                    <th className="cic-grid-th">Người dùng &amp; Phòng ban</th>
                    <th className="cic-grid-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {pagination.pageItems.map((item) => (
                    <PortalCicKeysInlineRow
                      key={item.id}
                      item={item}
                      customerId={customerId}
                      inlineMode={inlineMode}
                      selected={selectedIds.has(item.id)}
                      onToggleSelect={handleToggleSelect}
                      useShortPortalPaths={useShortPortalPaths}
                      onUpdated={handleItemUpdated}
                      onOpenDetail={setDetailTarget}
                      onOpenCheckinLink={(target) => setCheckinTargets([target])}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            <PortalCicKeysMobileCards
              items={pagination.pageItems}
              onCopyKey={(item) => void handleCopyMobile(item)}
              onOpenDetail={setDetailTarget}
              onOpenCheckin={(item) => setCheckinTargets([item])}
            />

            {(statusFilter === "active" && counts.revoked > 0) || inlineMode ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-[12px] text-slate-500">
                {statusFilter === "active" && counts.revoked > 0 ? (
                  <span>
                    Đã ẩn {counts.revoked} mã đã thu hồi — chọn bộ lọc &quot;Đã thu hồi&quot; để xem lịch sử che mã.
                  </span>
                ) : (
                  <span />
                )}
                {inlineMode ? (
                  <span className="hidden md:inline">
                    Nhấn <strong>Tab</strong> để chuyển ô, <strong>Enter</strong> để lưu nhanh từng dòng.
                  </span>
                ) : null}
              </div>
            ) : null}
            <CicPagination {...pagination.controlsProps} itemLabel="bản quyền" />
          </>
        )}
      </div>

      <PortalCicKeyDetailDrawer
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        customerId={customerId}
        target={detailTarget}
        onUpdated={handleItemUpdated}
      />

      <PortalCicKeysImportDrawer
        open={importOpen}
        onOpenChange={setImportOpen}
        customerId={customerId}
        onDownloadTemplate={() =>
          downloadPortalCicKeysCsv(
            keys.filter((k) => !k.isRevokedLocked),
            companyName,
          )
        }
        onCommitted={handleBatchCommitted}
      />

      <PortalCheckinLinkDrawer
        open={checkinTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setCheckinTargets([]);
        }}
        customerId={customerId}
        targets={checkinTargets}
        onLinksChanged={handleLinksChanged}
      />
    </div>
  );
}

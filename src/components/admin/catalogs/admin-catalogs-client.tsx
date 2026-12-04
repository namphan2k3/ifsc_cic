"use client";

import * as React from "react";
import { Eye, EyeOff, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  CATALOG_TYPE_LABELS,
  type CatalogItem,
  type CatalogType,
} from "@/features/catalogs/schema";
import { CatalogDrawer } from "./catalog-drawer";

const CATALOG_TABS: CatalogType[] = [
  "vendor",
  "software_category",
  "license_type",
  "duration_preset",
  "delivery_method",
];

interface AdminCatalogsClientProps {
  initialItems: CatalogItem[];
  canManage: boolean;
}

export function AdminCatalogsClient({
  initialItems,
  canManage,
}: AdminCatalogsClientProps) {
  const [items, setItems] = React.useState<CatalogItem[]>(initialItems);
  const [activeTab, setActiveTab] = React.useState<CatalogType>("vendor");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<CatalogItem | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<CatalogItem | null>(null);
  const [toggling, setToggling] = React.useState(false);

  const countByType = React.useMemo(() => {
    const map: Record<CatalogType, number> = {
      vendor: 0,
      software_category: 0,
      license_type: 0,
      duration_preset: 0,
      delivery_method: 0,
    };
    for (const item of items) {
      map[item.catalogType] += 1;
    }
    return map;
  }, [items]);

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => item.catalogType === activeTab)
      .filter((item) => {
        if (statusFilter === "active") return item.isActive;
        if (statusFilter === "inactive") return !item.isActive;
        return true;
      })
      .filter((item) => {
        if (!q) return true;
        const noteText =
          typeof item.metaJson.note === "string" ? item.metaJson.note.toLowerCase() : "";
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          noteText.includes(q)
        );
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi"));
  }, [items, activeTab, search, statusFilter]);

  const pagination = usePagination(filteredItems, { defaultPageSize: 20 });

  function handleSaved(saved: CatalogItem, isNew: boolean) {
    setItems((prev) =>
      isNew ? [...prev, saved] : prev.map((row) => (row.id === saved.id ? saved : row)),
    );
  }

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const nextActive = !toggleTarget.isActive;
      const res = await fetch(`/api/admin/catalogs/${toggleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = (await res.json()) as { data?: CatalogItem; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể thay đổi trạng thái danh mục.");
        return;
      }
      setItems((prev) =>
        prev.map((row) => (row.id === json.data?.id ? json.data : row)),
      );
      toast.success(
        nextActive
          ? `Đã bật lại "${json.data.name}".`
          : `Đã tạm ẩn "${json.data.name}".`,
      );
      setToggleTarget(null);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Danh mục Thuộc tính</span>
          <InfoTooltip content="Quản lý 5 nhóm thuộc tính dùng chung cho Sản phẩm, Hợp đồng và Kho Key. Hệ thống chỉ ẩn/hiện mềm để bảo toàn lịch sử bản quyền." />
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
            <span>Thêm mục mới</span>
          </button>
        ) : null}
      </div>

      {/* 5-Tab Sub-Nav */}
      <div className="scrollbar-thin flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-slate-200 bg-white p-1.5">
        {CATALOG_TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveTab(tab);
                setSearch("");
              }}
              className={
                isActive
                  ? "rounded-lg bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-700"
                  : "rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              }
            >
              {CATALOG_TYPE_LABELS[tab]} ({countByType[tab]})
            </button>
          );
        })}
      </div>

      {/* Table + Mobile Cards Container */}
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
                placeholder="Tìm theo mã hoặc tên hiển thị..."
                className="input-cic !h-9 !pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              aria-label="Lọc trạng thái"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Tạm ẩn</option>
            </select>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị {filteredItems.length} / {countByType[activeTab]} mục
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th w-36 text-left text-slate-600">Mã danh mục</th>
                <th className="cic-grid-th w-48 text-left text-slate-600">Tên hiển thị</th>
                {activeTab === "duration_preset" ? (
                  <th className="cic-grid-th w-24 text-center text-slate-600">Số tháng</th>
                ) : null}
                <th className="cic-grid-th text-left text-slate-600">Ghi chú nghiệp vụ</th>
                <th className="cic-grid-th w-16 text-center text-slate-600">Thứ tự</th>
                <th className="cic-grid-th w-28 text-left text-slate-600">Trạng thái</th>
                {canManage ? (
                  <th className="cic-grid-th w-24 text-right text-slate-600">Thao tác</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    Không có mục danh mục nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((item) => (
                  <tr key={item.id}>
                    <td className="cic-grid-cell font-semibold text-slate-900 tabular-nums">
                      {item.code}
                    </td>
                    <td className="cic-grid-cell font-semibold text-slate-900">
                      {item.name}
                    </td>
                    {activeTab === "duration_preset" ? (
                      <td className="cic-grid-cell text-center font-medium text-slate-700 tabular-nums">
                        {typeof item.metaJson.months === "number"
                          ? `${item.metaJson.months} tháng`
                          : "Vĩnh viễn"}
                      </td>
                    ) : null}
                    <td className="cic-grid-cell text-slate-500">
                      {typeof item.metaJson.note === "string" && item.metaJson.note
                        ? item.metaJson.note
                        : "—"}
                    </td>
                    <td className="cic-grid-cell text-center text-slate-600 tabular-nums">
                      {item.sortOrder}
                    </td>
                    <td className="cic-grid-cell">
                      <span
                        className={
                          item.isActive
                            ? "inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                        }
                      >
                        {item.isActive ? "Hoạt động" : "Tạm ẩn"}
                      </span>
                    </td>
                    {canManage ? (
                      <td className="cic-grid-cell whitespace-nowrap text-right">
                        <button
                          type="button"
                          title="Chỉnh sửa"
                          onClick={() => {
                            setEditingItem(item);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          title={item.isActive ? "Tạm ẩn" : "Hiện lại"}
                          onClick={() => setToggleTarget(item)}
                          className={
                            item.isActive
                              ? "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              : "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                          }
                        >
                          {item.isActive ? (
                            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                          ) : (
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                          )}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Không có mục danh mục nào phù hợp bộ lọc.
            </div>
          ) : (
            pagination.pageItems.map((item) => (
              <div key={item.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">
                      {item.name}
                    </div>
                    <div className="text-[11.5px] font-medium text-slate-500 tabular-nums">
                      Mã: {item.code}
                      {activeTab === "duration_preset"
                        ? ` · ${typeof item.metaJson.months === "number" ? `${item.metaJson.months} tháng` : "Vĩnh viễn"}`
                        : ""}
                    </div>
                  </div>
                  <span
                    className={
                      item.isActive
                        ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700"
                        : "shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500"
                    }
                  >
                    {item.isActive ? "Hoạt động" : "Tạm ẩn"}
                  </span>
                </div>
                {typeof item.metaJson.note === "string" && item.metaJson.note ? (
                  <p className="text-xs text-slate-500">{item.metaJson.note}</p>
                ) : null}
                {canManage ? (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setDrawerOpen(true);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-bold text-brand-700"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setToggleTarget(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700"
                    >
                      {item.isActive ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Ẩn</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Hiện</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
        <CicPagination {...pagination.controlsProps} itemLabel="mục danh mục" />
      </div>

      <CatalogDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        catalogType={activeTab}
        editingItem={editingItem}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(next) => {
          if (!next) setToggleTarget(null);
        }}
        title={
          toggleTarget?.isActive
            ? "Tạm ẩn mục danh mục?"
            : "Bật lại mục danh mục?"
        }
        description={
          toggleTarget?.isActive
            ? `Mục "${toggleTarget.name}" sẽ ngừng xuất hiện khi tạo sản phẩm hoặc hợp đồng mới, nhưng vẫn giữ nguyên trên các bản quyền cũ.`
            : `Mục "${toggleTarget?.name ?? ""}" sẽ xuất hiện lại trong các danh sách chọn.`
        }
        confirmLabel={toggleTarget?.isActive ? "Tạm ẩn" : "Bật lại"}
        variant={toggleTarget?.isActive ? "danger" : "brand"}
        loading={toggling}
        onConfirm={handleConfirmToggle}
      />
    </div>
  );
}

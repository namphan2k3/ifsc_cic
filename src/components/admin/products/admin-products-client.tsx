"use client";

import * as React from "react";
import {
  BookOpen,
  CalendarClock,
  Download,
  Infinity as InfinityIcon,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  EXPIRY_MODE_LABELS,
  LICENSE_MODEL_LABELS,
  type ExpiryMode,
  type Product,
} from "@/features/products/schema";
import type { CatalogItem } from "@/features/catalogs/schema";
import { ProductDrawer } from "./product-drawer";

interface AdminProductsClientProps {
  initialProducts: Product[];
  vendors: CatalogItem[];
  categories: CatalogItem[];
  deliveryMethods: CatalogItem[];
  durationPresets: CatalogItem[];
  canManage: boolean;
}

export function AdminProductsClient({
  initialProducts,
  vendors,
  categories,
  deliveryMethods,
  durationPresets,
  canManage,
}: AdminProductsClientProps) {
  const [products, setProducts] = React.useState<Product[]>(initialProducts);
  const [search, setSearch] = React.useState("");
  const [vendorFilter, setVendorFilter] = React.useState("all");
  const [expiryFilter, setExpiryFilter] = React.useState<ExpiryMode | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<Product | null>(null);
  const [toggling, setToggling] = React.useState(false);

  const vendorOptions = React.useMemo(() => {
    const names = new Set<string>();
    for (const v of vendors) names.add(v.name);
    for (const p of products) names.add(p.vendorName);
    return Array.from(names);
  }, [vendors, products]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (expiryFilter !== "all" && item.expiryMode !== expiryFilter) return false;
      if (vendorFilter !== "all" && item.vendorName !== vendorFilter) return false;
      if (q) {
        const hit =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.vendorName.toLowerCase().includes(q) ||
          (item.categoryName?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [products, search, vendorFilter, expiryFilter, statusFilter]);

  const pagination = usePagination(filteredProducts, { defaultPageSize: 20 });

  function handleSaved(saved: Product, isNew: boolean) {
    setProducts((prev) =>
      isNew ? [saved, ...prev] : prev.map((row) => (row.id === saved.id ? saved : row)),
    );
  }

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const nextStatus = toggleTarget.status === "active" ? "inactive" : "active";
      const res = await fetch(`/api/admin/products/${toggleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { data?: Product; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể thay đổi trạng thái sản phẩm.");
        return;
      }
      setProducts((prev) =>
        prev.map((row) => (row.id === json.data?.id ? json.data : row)),
      );
      toast.success(
        nextStatus === "active"
          ? `Đã kích hoạt lại "${json.data.name}".`
          : `Đã tạm ngưng "${json.data.name}".`,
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
          <span>Sản phẩm Phần mềm</span>
          <InfoTooltip content="Khai báo phần mềm đa hãng, cơ chế kiểm tra thời hạn và đường dẫn tải bộ cài/hướng dẫn hiển thị trực tiếp trên Cổng Khách hàng." />
        </h1>
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setDrawerOpen(true);
            }}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Thêm sản phẩm</span>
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
                placeholder="Tìm mã SKU, tên phần mềm, hãng..."
                className="input-cic !h-9 !pl-8 text-xs"
              />
            </div>

            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              aria-label="Lọc theo hãng"
              className="input-cic !h-9 !w-auto max-w-[200px] text-xs"
            >
              <option value="all">Tất cả hãng</option>
              {vendorOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value as ExpiryMode | "all")}
              aria-label="Lọc theo cơ chế hạn"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả cơ chế hạn</option>
              {(Object.keys(EXPIRY_MODE_LABELS) as ExpiryMode[]).map((key) => (
                <option key={key} value={key}>
                  {EXPIRY_MODE_LABELS[key]}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              aria-label="Lọc trạng thái sản phẩm"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang kinh doanh</option>
              <option value="inactive">Tạm ngưng</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị {filteredProducts.length} / {products.length} sản phẩm
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-600">Sản phẩm / Hãng</th>
                <th className="cic-grid-th w-44 text-left text-slate-600">
                  Phân loại &amp; Kiểu License
                </th>
                <th className="cic-grid-th w-40 text-left text-slate-600">
                  Cơ chế kiểm tra hạn
                </th>
                <th className="cic-grid-th w-36 text-left text-slate-600">
                  Download &amp; HDSD
                </th>
                <th className="cic-grid-th w-28 text-left text-slate-600">Trạng thái</th>
                {canManage ? (
                  <th className="cic-grid-th w-24 text-right text-slate-600">Thao tác</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 6 : 5}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    Không có sản phẩm phần mềm nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((item) => (
                  <tr key={item.id}>
                    <td className="cic-grid-cell">
                      <div title={item.name} className="truncate font-semibold text-slate-900">
                        {item.name}
                      </div>
                      <div className="mt-0.5 truncate text-[11.5px] text-slate-500 tabular-nums">
                        SKU: {item.code} · {item.vendorName}
                        {item.version ? ` · v${item.version}` : ""}
                      </div>
                    </td>
                    <td className="cic-grid-cell">
                      <div className="font-medium text-slate-800">
                        {item.categoryName ?? "Chưa phân loại"}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-slate-500">
                        {LICENSE_MODEL_LABELS[item.licenseModel]}
                      </div>
                    </td>
                    <td className="cic-grid-cell">
                      {item.expiryMode === "vendor_api" ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>OpenAPI Hãng</span>
                        </div>
                      ) : item.expiryMode === "fixed_months" ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <CalendarClock
                            className="h-3.5 w-3.5 text-slate-400"
                            strokeWidth={1.75}
                          />
                          <span className="tabular-nums">
                            Gói {item.defaultDurationMonths ?? 12} tháng
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <InfinityIcon
                            className="h-3.5 w-3.5 text-slate-400"
                            strokeWidth={1.75}
                          />
                          <span>Vĩnh viễn</span>
                        </div>
                      )}
                      {item.deliveryMethod ? (
                        <div className="mt-0.5 truncate text-[11.5px] text-slate-500">
                          {item.deliveryMethod}
                        </div>
                      ) : null}
                    </td>
                    <td className="cic-grid-cell">
                      <div className="flex items-center gap-3 text-xs font-medium">
                        {item.installerUrl ? (
                          <a
                            href={item.installerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>Bộ cài</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">Chưa có bộ cài</span>
                        )}
                        {item.guideUrl ? (
                          <a
                            href={item.guideUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-brand-600 hover:underline"
                          >
                            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>HDSD</span>
                          </a>
                        ) : null}
                      </div>
                    </td>
                    <td className="cic-grid-cell">
                      <span
                        className={
                          item.status === "active"
                            ? "inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                        }
                      >
                        {item.status === "active" ? "Hoạt động" : "Tạm ngưng"}
                      </span>
                    </td>
                    {canManage ? (
                      <td className="cic-grid-cell whitespace-nowrap text-right">
                        <button
                          type="button"
                          title="Chỉnh sửa sản phẩm"
                          onClick={() => {
                            setEditingProduct(item);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          title={
                            item.status === "active"
                              ? "Tạm ngưng kinh doanh"
                              : "Kích hoạt lại"
                          }
                          onClick={() => setToggleTarget(item)}
                          className={
                            item.status === "active"
                              ? "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              : "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                          }
                        >
                          {item.status === "active" ? (
                            <PowerOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                          ) : (
                            <Power className="h-3.5 w-3.5" strokeWidth={1.75} />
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
          {filteredProducts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Không có sản phẩm phần mềm nào phù hợp bộ lọc.
            </div>
          ) : (
            pagination.pageItems.map((item) => (
              <div key={item.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">{item.name}</div>
                    <div className="text-[11.5px] text-slate-500 tabular-nums">
                      SKU: {item.code} · {item.vendorName}
                    </div>
                  </div>
                  <span
                    className={
                      item.status === "active"
                        ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700"
                        : "shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500"
                    }
                  >
                    {item.status === "active" ? "Hoạt động" : "Tạm ngưng"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                  <div>
                    <span className="block text-[10.5px] text-slate-400">Cơ chế hạn</span>
                    <span className="font-semibold text-slate-700">
                      {EXPIRY_MODE_LABELS[item.expiryMode]}
                      {item.expiryMode === "fixed_months" && item.defaultDurationMonths
                        ? ` (${item.defaultDurationMonths}T)`
                        : ""}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10.5px] text-slate-400">Download Hub</span>
                    <span className="font-medium text-emerald-700">
                      {item.installerUrl ? "Có bộ cài" : "Chưa gắn link"}
                    </span>
                  </div>
                </div>

                {canManage ? (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(item);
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
                      {item.status === "active" ? "Tạm ngưng" : "Kích hoạt"}
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
        <CicPagination {...pagination.controlsProps} itemLabel="sản phẩm" />
      </div>

      <ProductDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingProduct={editingProduct}
        vendors={vendors}
        categories={categories}
        deliveryMethods={deliveryMethods}
        durationPresets={durationPresets}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(next) => {
          if (!next) setToggleTarget(null);
        }}
        title={
          toggleTarget?.status === "active"
            ? "Tạm ngưng sản phẩm phần mềm?"
            : "Kích hoạt lại sản phẩm phần mềm?"
        }
        description={
          toggleTarget?.status === "active"
            ? `Sản phẩm "${toggleTarget.name}" sẽ không xuất hiện khi tạo hợp đồng mới, nhưng vẫn giữ nguyên lịch sử và bộ cài cho khách hàng đã mua.`
            : `Sản phẩm "${toggleTarget?.name ?? ""}" sẽ xuất hiện lại trong danh sách bán hàng và cấp Key.`
        }
        confirmLabel={toggleTarget?.status === "active" ? "Tạm ngưng" : "Kích hoạt lại"}
        variant={toggleTarget?.status === "active" ? "danger" : "brand"}
        loading={toggling}
        onConfirm={handleConfirmToggle}
      />
    </div>
  );
}

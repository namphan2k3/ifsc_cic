"use client";

import * as React from "react";
import {
  Building2,
  Eye,
  FileSpreadsheet,
  Landmark,
  Pencil,
  Plus,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  ENTITY_TYPE_LABELS,
  type Customer,
  type EntityType,
} from "@/features/customers/schema";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import { Customer360Drawer } from "./customer-360-drawer";

interface AdminCustomersClientProps {
  initialCustomers: Customer[];
  contactsByCustomer: Record<string, CustomerContact[]>;
  contractsByCustomer: Record<string, ContractListItem[]>;
  keysByCustomer: Record<string, LicenseKeyListItem[]>;
  canManage: boolean;
}

export function AdminCustomersClient({
  initialCustomers,
  contactsByCustomer,
  contractsByCustomer,
  keysByCustomer,
  canManage,
}: AdminCustomersClientProps) {
  const [customers, setCustomers] = React.useState<Customer[]>(initialCustomers);
  const [search, setSearch] = React.useState("");
  const [entityFilter, setEntityFilter] = React.useState<EntityType | "all">("all");
  const [portalFilter, setPortalFilter] = React.useState<"all" | "enabled" | "none">("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(null);

  const stats = React.useMemo(() => {
    let portalEnabled = 0;
    let enterprises = 0;
    let stateAgencies = 0;
    for (const c of customers) {
      if (c.entityType === "enterprise") enterprises += 1;
      if (c.entityType === "state_agency") stateAgencies += 1;
      const list = contactsByCustomer[c.id] ?? [];
      if (list.some((ct) => ct.canLogin && ct.isActive)) portalEnabled += 1;
    }
    return { total: customers.length, portalEnabled, enterprises, stateAgencies };
  }, [customers, contactsByCustomer]);

  const filteredCustomers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((item) => {
      if (entityFilter !== "all" && item.entityType !== entityFilter) return false;
      const contacts = contactsByCustomer[item.id] ?? [];
      const hasPortal = contacts.some((ct) => ct.canLogin && ct.isActive);
      if (portalFilter === "enabled" && !hasPortal) return false;
      if (portalFilter === "none" && hasPortal) return false;
      if (q) {
        const hit =
          item.companyName.toLowerCase().includes(q) ||
          item.taxCode.toLowerCase().includes(q) ||
          (item.shortName?.toLowerCase().includes(q) ?? false) ||
          (item.province?.toLowerCase().includes(q) ?? false) ||
          (item.saleOwnerName?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [customers, contactsByCustomer, search, entityFilter, portalFilter]);

  const pagination = usePagination(filteredCustomers, { defaultPageSize: 20 });

  function handleSaved(saved: Customer, isNew: boolean) {
    setCustomers((prev) =>
      isNew ? [saved, ...prev] : prev.map((row) => (row.id === saved.id ? saved : row)),
    );
  }

  function handleExportCsv() {
    const headers = [
      "Mã số thuế",
      "Phân loại",
      "Tên pháp nhân",
      "Tỉnh/TP",
      "Địa chỉ",
      "Sale phụ trách",
      "Email Sale",
    ];
    const rows = filteredCustomers.map((c) => [
      c.taxCode,
      ENTITY_TYPE_LABELS[c.entityType],
      c.companyName,
      c.province ?? "",
      c.address ?? "",
      c.saleOwnerName ?? "",
      c.saleOwnerEmail ?? "",
    ]);
    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `danh-sach-khach-hang-cic-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Đã xuất ${filteredCustomers.length} khách hàng ra tệp CSV.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Danh sách Khách hàng</span>
          <InfoTooltip content="Định danh chuẩn theo Mã số thuế 10/13 số (Doanh nghiệp), mã ĐVQHNS (Cơ quan NN) hoặc CCCD/SĐT (Cá nhân). Hỗ trợ Tra cứu MST tự động và xem chi tiết 360°." />
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary-cic inline-flex items-center gap-1.5 text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Xuất Excel</span>
          </button>
          {canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setDrawerOpen(true);
              }}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Thêm khách hàng</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 4 Compact KPI Cards (2x2 Mobile, 4x1 Desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Tổng đơn vị</span>
            <Building2 className="h-4 w-4 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl tabular-nums">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Đã bật Portal</span>
            <UserCheck className="h-4 w-4 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="mt-1 text-xl font-bold text-emerald-700 sm:text-2xl tabular-nums">
            {stats.portalEnabled}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Doanh nghiệp</span>
            <Users className="h-4 w-4 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl tabular-nums">
            {stats.enterprises}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Cơ quan NN</span>
            <Landmark className="h-4 w-4 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="mt-1 text-xl font-bold text-brand-600 sm:text-2xl tabular-nums">
            {stats.stateAgencies}
          </div>
        </div>
      </div>

      {/* Main List Card */}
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
                placeholder="Tìm tên đơn vị, MST, tỉnh/TP, Sale..."
                className="input-cic !h-9 !pl-8 text-xs"
              />
            </div>

            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value as EntityType | "all")}
              aria-label="Lọc theo phân loại đơn vị"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả phân loại</option>
              {(Object.keys(ENTITY_TYPE_LABELS) as EntityType[]).map((key) => (
                <option key={key} value={key}>
                  {ENTITY_TYPE_LABELS[key]}
                </option>
              ))}
            </select>

            <select
              value={portalFilter}
              onChange={(e) =>
                setPortalFilter(e.target.value as "all" | "enabled" | "none")
              }
              aria-label="Lọc theo trạng thái Portal"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả Portal</option>
              <option value="enabled">Đã kích hoạt</option>
              <option value="none">Chưa mở Portal</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị {filteredCustomers.length} / {customers.length} đơn vị
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-600">Đơn vị / Mã số thuế</th>
                <th className="cic-grid-th w-44 text-left text-slate-600">Phân loại & Khu vực</th>
                <th className="cic-grid-th w-52 text-left text-slate-600">Đầu mối IT / Sale CIC</th>
                <th className="cic-grid-th w-32 text-left text-slate-600">Cổng KH</th>
                <th className="cic-grid-th w-24 text-right text-slate-600">Thao tác</th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                    Không có đơn vị khách hàng nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((item) => {
                  const contacts = contactsByCustomer[item.id] ?? [];
                  const activeContact = contacts.find((c) => c.canLogin && c.isActive);
                  return (
                    <tr key={item.id}>
                      <td className="cic-grid-cell">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCustomer(item);
                            setDrawerOpen(true);
                          }}
                          className="text-left font-semibold text-slate-900 hover:text-brand-600"
                        >
                          {item.companyName}
                        </button>
                        <div className="mt-0.5 text-[11.5px] text-slate-500 tabular-nums">
                          MST: {item.taxCode}
                          {item.shortName ? ` · ${item.shortName}` : ""}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="font-medium text-slate-800">
                          {ENTITY_TYPE_LABELS[item.entityType]}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">
                          {item.province ?? "Chưa rõ khu vực"}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        {activeContact ? (
                          <>
                            <div className="font-medium text-slate-800">
                              {activeContact.fullName}
                            </div>
                            <div className="mt-0.5 truncate text-[11.5px] text-slate-500">
                              {activeContact.email}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-500">
                            {item.saleOwnerName ? `Sale: ${item.saleOwnerName}` : "Chưa gắn IT"}
                          </div>
                        )}
                      </td>
                      <td className="cic-grid-cell">
                        <span
                          className={
                            activeContact
                              ? "inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                              : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                          }
                        >
                          {activeContact ? "Đã kích hoạt" : "Chưa mở"}
                        </span>
                      </td>
                      <td className="cic-grid-cell whitespace-nowrap text-right">
                        <button
                          type="button"
                          title="Xem chi tiết 360°"
                          onClick={() => {
                            setEditingCustomer(item);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        {canManage ? (
                          <button
                            type="button"
                            title="Chỉnh sửa hồ sơ"
                            onClick={() => {
                              setEditingCustomer(item);
                              setDrawerOpen(true);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        ) : null}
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
          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Không có đơn vị khách hàng nào phù hợp bộ lọc.
            </div>
          ) : (
            pagination.pageItems.map((item) => {
              const contacts = contactsByCustomer[item.id] ?? [];
              const activeContact = contacts.find((c) => c.canLogin && c.isActive);
              return (
                <div key={item.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-slate-900">
                        {item.companyName}
                      </div>
                      <div className="text-[11.5px] text-slate-500 tabular-nums">
                        MST: {item.taxCode} · {ENTITY_TYPE_LABELS[item.entityType]}
                      </div>
                    </div>
                    <span
                      className={
                        activeContact
                          ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700"
                          : "shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500"
                      }
                    >
                      {activeContact ? "Đã mở Portal" : "Chưa mở"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="block text-[10.5px] text-slate-400">Khu vực</span>
                      <span className="truncate font-medium text-slate-700">
                        {item.province ?? "—"}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="block text-[10.5px] text-slate-400">Đầu mối IT</span>
                      <span className="block truncate font-medium text-slate-700">
                        {activeContact?.email ?? "Chưa gắn"}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomer(item);
                        setDrawerOpen(true);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-bold text-brand-700"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Xem 360°</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <CicPagination {...pagination.controlsProps} itemLabel="đơn vị" />
      </div>

      <Customer360Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingCustomer={editingCustomer}
        contacts={editingCustomer ? (contactsByCustomer[editingCustomer.id] ?? []) : []}
        contracts={editingCustomer ? (contractsByCustomer[editingCustomer.id] ?? []) : []}
        licenseKeys={editingCustomer ? (keysByCustomer[editingCustomer.id] ?? []) : []}
        canManage={canManage}
        onSaved={handleSaved}
      />
    </div>
  );
}

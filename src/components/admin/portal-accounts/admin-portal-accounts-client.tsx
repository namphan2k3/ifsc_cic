"use client";

import * as React from "react";
import {
  GitBranch,
  Lock,
  Mail,
  Pencil,
  Search,
  Unlock,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import type { Customer } from "@/features/customers/schema";
import type { PortalAccountListItem } from "@/features/customer-contacts/schema";
import { PortalAccountDrawer } from "./portal-account-drawer";

interface AdminPortalAccountsClientProps {
  initialAccounts: PortalAccountListItem[];
  customers: Customer[];
  canManage: boolean;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Chưa đăng nhập";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminPortalAccountsClient({
  initialAccounts,
  customers,
  canManage,
}: AdminPortalAccountsClientProps) {
  const [accounts, setAccounts] = React.useState<PortalAccountListItem[]>(initialAccounts);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "locked">("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<PortalAccountListItem | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<PortalAccountListItem | null>(null);
  const [mailTarget, setMailTarget] = React.useState<PortalAccountListItem | null>(null);
  const [processing, setProcessing] = React.useState(false);

  const filteredAccounts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((item) => {
      const enabled = item.contact.canLogin && item.contact.isActive;
      if (statusFilter === "active" && !enabled) return false;
      if (statusFilter === "locked" && enabled) return false;
      if (q) {
        const hit =
          item.contact.fullName.toLowerCase().includes(q) ||
          item.contact.email.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          item.taxCode.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [accounts, search, statusFilter]);

  const pagination = usePagination(filteredAccounts, { defaultPageSize: 20 });

  function handleSaved(saved: PortalAccountListItem, isNew: boolean) {
    setAccounts((prev) => {
      const next = isNew
        ? [saved, ...prev]
        : prev.map((row) => (row.contact.id === saved.contact.id ? saved : row));
      const emailKey = saved.contact.email.toLowerCase();
      const count = next.filter((r) => r.contact.email.toLowerCase() === emailKey).length;
      return next.map((r) =>
        r.contact.email.toLowerCase() === emailKey ? { ...r, linkedCompanyCount: count } : r,
      );
    });
  }

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setProcessing(true);
    try {
      const nextActive = !(toggleTarget.contact.isActive && toggleTarget.contact.canLogin);
      const res = await fetch(`/api/admin/portal-accounts/${toggleTarget.contact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive, canLogin: nextActive }),
      });
      const json = (await res.json()) as {
        data?: PortalAccountListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể thay đổi trạng thái tài khoản.");
        return;
      }
      handleSaved(json.data, false);
      toast.success(
        nextActive
          ? `Đã mở khóa tài khoản ${json.data.contact.fullName}.`
          : `Đã khóa tài khoản ${json.data.contact.fullName}.`,
      );
      setToggleTarget(null);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmSendMail() {
    if (!mailTarget) return;
    setProcessing(true);
    try {
      const res = await fetch(`/api/admin/portal-accounts/${mailTarget.contact.id}`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: { message: string };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi liên kết kích hoạt.");
        return;
      }
      toast.success(json.data.message);
      setMailTarget(null);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Tài khoản Cổng Khách hàng</span>
          <InfoTooltip content="Quản lý tập trung tài khoản IT khách hàng đăng nhập qlkh.cic.com.vn bằng Email OTP 6 số hoặc mật khẩu. Hỗ trợ 1 email quản lý nhiều chi nhánh." />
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
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Cấp tài khoản Portal</span>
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
                placeholder="Tìm email, họ tên, công ty, MST..."
                className="input-cic !h-9 !pl-8 text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "locked")
              }
              aria-label="Lọc trạng thái tài khoản Portal"
              className="input-cic !h-9 !w-auto text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="locked">Đã khóa</option>
            </select>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị {filteredAccounts.length} / {accounts.length} tài khoản
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-600">
                  Người liên hệ / Email đăng nhập
                </th>
                <th className="cic-grid-th text-left text-slate-600">Đơn vị quản lý</th>
                <th className="cic-grid-th w-44 text-left text-slate-600">
                  Đăng nhập gần nhất
                </th>
                <th className="cic-grid-th w-28 text-left text-slate-600">Trạng thái</th>
                {canManage ? (
                  <th className="cic-grid-th w-32 text-right text-slate-600">Thao tác</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 5 : 4}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    Không có tài khoản Cổng Khách hàng nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((item) => {
                  const enabled = item.contact.canLogin && item.contact.isActive;
                  return (
                    <tr key={item.contact.id}>
                      <td className="cic-grid-cell">
                        <div className="font-semibold text-slate-900">
                          {item.contact.fullName}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">
                          {item.contact.email}
                          {item.contact.phone ? ` · ${item.contact.phone}` : ""}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="font-medium text-slate-800">
                          {item.companyName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500 tabular-nums">
                          <span>MST: {item.taxCode}</span>
                          {item.linkedCompanyCount > 1 ? (
                            <span className="inline-flex items-center gap-1 font-medium text-brand-600">
                              <GitBranch className="h-3 w-3" strokeWidth={1.75} />
                              <span>Đa công ty ({item.linkedCompanyCount})</span>
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="cic-grid-cell text-xs text-slate-600 tabular-nums">
                        {formatDateTime(item.contact.lastLoginAt)}
                      </td>
                      <td className="cic-grid-cell">
                        <span
                          className={
                            enabled
                              ? "inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                              : "inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
                          }
                        >
                          {enabled ? "Hoạt động" : "Đã khóa"}
                        </span>
                      </td>
                      {canManage ? (
                        <td className="cic-grid-cell whitespace-nowrap text-right">
                          {enabled ? (
                            <button
                              type="button"
                              title="Gửi email kích hoạt / đặt mật khẩu"
                              onClick={() => setMailTarget(item)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                            >
                              <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            title="Chỉnh sửa tài khoản"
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
                            title={enabled ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                            onClick={() => setToggleTarget(item)}
                            className={
                              enabled
                                ? "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                : "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                            }
                          >
                            {enabled ? (
                              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                            ) : (
                              <Unlock className="h-3.5 w-3.5" strokeWidth={1.75} />
                            )}
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredAccounts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Không có tài khoản Cổng Khách hàng nào phù hợp bộ lọc.
            </div>
          ) : (
            pagination.pageItems.map((item) => {
              const enabled = item.contact.canLogin && item.contact.isActive;
              return (
                <div key={item.contact.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-slate-900">
                        {item.contact.fullName}
                      </div>
                      <div className="truncate text-[11.5px] text-slate-500">
                        {item.contact.email}
                      </div>
                    </div>
                    <span
                      className={
                        enabled
                          ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700"
                          : "shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700"
                      }
                    >
                      {enabled ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div className="font-medium text-slate-800">{item.companyName}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      MST: {item.taxCode}
                    </div>
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {enabled ? (
                        <button
                          type="button"
                          onClick={() => setMailTarget(item)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700"
                        >
                          <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Gửi link</span>
                        </button>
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
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setToggleTarget(item)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700"
                      >
                        {enabled ? "Khóa" : "Mở khóa"}
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
        <CicPagination {...pagination.controlsProps} itemLabel="tài khoản" />
      </div>

      <PortalAccountDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingItem={editingItem}
        customers={customers}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(next) => {
          if (!next) setToggleTarget(null);
        }}
        title={
          toggleTarget && toggleTarget.contact.isActive && toggleTarget.contact.canLogin
            ? "Khóa tài khoản Cổng Khách hàng?"
            : "Mở khóa tài khoản Cổng Khách hàng?"
        }
        description={
          toggleTarget && toggleTarget.contact.isActive && toggleTarget.contact.canLogin
            ? `Tài khoản "${toggleTarget.contact.email}" tại "${toggleTarget.companyName}" sẽ lập tức bị thu hồi quyền đăng nhập và nhận mã OTP (không ảnh hưởng các công ty khác nếu là tài khoản đa công ty).`
            : `Tài khoản "${toggleTarget?.contact.email ?? ""}" sẽ được phép đăng nhập lại vào qlkh.cic.com.vn.`
        }
        confirmLabel={
          toggleTarget && toggleTarget.contact.isActive && toggleTarget.contact.canLogin
            ? "Khóa tài khoản"
            : "Mở khóa"
        }
        variant={
          toggleTarget && toggleTarget.contact.isActive && toggleTarget.contact.canLogin
            ? "danger"
            : "brand"
        }
        loading={processing}
        onConfirm={handleConfirmToggle}
      />

      <ConfirmDialog
        open={Boolean(mailTarget)}
        onOpenChange={(next) => {
          if (!next) setMailTarget(null);
        }}
        title="Gửi liên kết kích hoạt / đặt mật khẩu?"
        description={`Hệ thống sẽ sinh mã bảo mật dùng 1 lần (hiệu lực 24 giờ) và gửi hướng dẫn đăng nhập tới ${mailTarget?.contact.email ?? ""}.`}
        confirmLabel="Gửi liên kết ngay"
        variant="brand"
        loading={processing}
        onConfirm={handleConfirmSendMail}
      />
    </div>
  );
}

"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Lock,
  Pencil,
  Search,
  ShieldCheck,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { CicDataGrid } from "@/components/ui/cic-data-grid";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast-provider";
import type { AdminRole, AdminUser } from "@/features/admin-users/schema";
import { ROLE_LABELS } from "../admin-nav-config";
import { AdminUserDrawer } from "./admin-user-drawer";
import { RbacPermissionMatrix } from "./rbac-permission-matrix";

export interface AdminUsersClientProps {
  initialUsers: AdminUser[];
  currentAdminId: string;
}

export function AdminUsersClient({
  initialUsers,
  currentAdminId,
}: AdminUsersClientProps) {
  const [activeSubTab, setActiveSubTab] = React.useState<"staff" | "matrix">("staff");
  const [users, setUsers] = React.useState<AdminUser[]>(initialUsers);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<AdminRole | "all">("all");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<AdminUser | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<AdminUser | null>(null);
  const [toggling, setToggling] = React.useState(false);

  const roleCounts = React.useMemo(() => {
    const counts: Record<AdminRole, number> = {
      super_admin: 0,
      license_operator: 0,
      sales_viewer: 0,
    };
    for (const u of users) {
      counts[u.role] += 1;
    }
    return counts;
  }, [users]);

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (q) {
        const hit =
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.unitCode?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [users, search, roleFilter]);

  function handleUserSaved(saved: AdminUser) {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === saved.id);
      if (exists) return prev.map((u) => (u.id === saved.id ? saved : u));
      return [saved, ...prev];
    });
  }

  async function handleConfirmToggleActive() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/admin/users/${toggleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !toggleTarget.isActive }),
      });
      const json = (await res.json()) as { data?: AdminUser; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể thay đổi trạng thái tài khoản.");
        return;
      }
      handleUserSaved(json.data);
      toast.success(
        json.data.isActive
          ? `Đã mở khóa tài khoản ${json.data.fullName}.`
          : `Đã khóa tài khoản ${json.data.fullName}.`,
      );
      setToggleTarget(null);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setToggling(false);
    }
  }

  const columns = React.useMemo<ColumnDef<AdminUser, unknown>[]>(
    () => [
      {
        id: "stt",
        header: "STT",
        enableSorting: false,
        meta: { widthClassName: "w-14", cellClassName: "text-slate-500" },
        cell: ({ row }) => String(row.index + 1).padStart(2, "0"),
      },
      {
        accessorKey: "fullName",
        header: "Nhân sự",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div>
              <div className="cic-grid-strong text-slate-900">{item.fullName}</div>
              <div className="cic-grid-sub text-slate-400">{item.username}</div>
            </div>
          );
        },
      },
      {
        accessorKey: "email",
        header: "Email công vụ",
        cell: ({ row }) => <span className="text-slate-700">{row.original.email}</span>,
      },
      {
        accessorKey: "unitCode",
        header: "Đơn vị",
        cell: ({ row }) => (
          <span className="text-slate-600">{row.original.unitCode ?? "—"}</span>
        ),
      },
      {
        accessorKey: "role",
        header: "Vai trò",
        meta: { widthClassName: "w-48" },
        cell: ({ row }) => (
          <span className="font-medium text-slate-800">
            {ROLE_LABELS[row.original.role]}
          </span>
        ),
      },
      {
        accessorKey: "isActive",
        header: "Trạng thái",
        meta: { widthClassName: "w-40" },
        cell: ({ row }) =>
          row.original.isActive ? (
            <span className="font-medium text-emerald-600">● Đang hoạt động</span>
          ) : (
            <span className="font-medium text-slate-400">● Tạm khóa</span>
          ),
      },
      {
        id: "actions",
        header: "Thao tác",
        enableSorting: false,
        meta: { widthClassName: "w-28 text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const item = row.original;
          const isSelf = item.id === currentAdminId;
          return (
            <div className="inline-flex items-center justify-end gap-1">
              <button
                type="button"
                title="Sửa & phân quyền nhân sự"
                onClick={() => {
                  setEditingUser(item);
                  setDrawerOpen(true);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>

              {!isSelf && (
                <button
                  type="button"
                  title={item.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                  onClick={() => setToggleTarget(item)}
                  className={
                    item.isActive
                      ? "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      : "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                  }
                >
                  {item.isActive ? (
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [currentAdminId],
  );

  return (
    <div className="space-y-4">
      {/* CIC ERP Sub-Nav Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2">
        <div className="scrollbar-thin flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            onClick={() => setActiveSubTab("staff")}
            className={
              activeSubTab === "staff"
                ? "inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700"
                : "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            }
          >
            <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Danh sách nhân sự ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("matrix")}
            className={
              activeSubTab === "matrix"
                ? "inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700"
                : "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            }
          >
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Vai trò & Ma trận phân quyền (3)</span>
          </button>
        </div>

        {activeSubTab === "staff" && (
          <button
            type="button"
            onClick={() => {
              setEditingUser(null);
              setDrawerOpen(true);
            }}
            className="btn-primary-cic inline-flex h-8 items-center gap-1.5 px-3.5 text-xs"
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Thêm nhân sự</span>
          </button>
        )}
      </div>

      {activeSubTab === "matrix" ? (
        <RbacPermissionMatrix roleCounts={roleCounts} />
      ) : (
        <div className="cic-surface-card space-y-5">
          <div className="flex items-baseline gap-3">
            <h1 className="cic-page-title">Nhân sự & Phân quyền</h1>
            <span className="text-[13px] font-medium text-slate-400">
              Tổng: {users.length} tài khoản
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-[15px] w-[15px] text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo họ tên, tài khoản, email, đơn vị..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3.5 text-[13px] text-slate-800 placeholder:text-slate-400 focus:border-brand-300 focus:outline-none"
              />
            </div>

            <span className="text-xs text-slate-500">
              Kết quả: <strong className="text-slate-800">{filteredUsers.length}</strong> bản ghi
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "super_admin", "license_operator", "sales_viewer"] as const).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={
                    roleFilter === r ? "cic-filter-pill-active" : "cic-filter-pill"
                  }
                >
                  {r === "all" ? "Tất cả" : ROLE_LABELS[r]}
                </button>
              ),
            )}
          </div>

          <CicDataGrid
            data={filteredUsers}
            columns={columns}
            getRowId={(row) => row.id}
            emptyTitle="Không tìm thấy nhân sự phù hợp"
          />
        </div>
      )}

      <AdminUserDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingUser={editingUser}
        onSaved={handleUserSaved}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={
          toggleTarget?.isActive
            ? `Khóa tài khoản ${toggleTarget.fullName}?`
            : `Mở khóa tài khoản ${toggleTarget?.fullName ?? ""}?`
        }
        description={
          toggleTarget?.isActive
            ? "Nhân sự này sẽ không thể đăng nhập vào hệ thống cho tới khi được mở khóa lại."
            : "Cho phép nhân sự này đăng nhập lại theo đúng vai trò đã gán."
        }
        confirmLabel={toggleTarget?.isActive ? "Đồng ý khóa" : "Mở khóa"}
        variant={toggleTarget?.isActive ? "danger" : "brand"}
        loading={toggling}
        onConfirm={handleConfirmToggleActive}
      />
    </div>
  );
}

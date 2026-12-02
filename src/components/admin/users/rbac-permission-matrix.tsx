"use client";

import * as React from "react";
import * as Switch from "@radix-ui/react-switch";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { toast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/cn";
import type { AdminRole } from "@/features/admin-users/schema";

interface ModulePermRow {
  moduleKey: string;
  label: string;
  tooltip: string;
  view: boolean;
  write: boolean;
  delete: boolean;
  exportDoc: boolean | null;
  special: boolean;
  specialTooltip: string;
}

interface RoleConfig {
  role: AdminRole;
  name: string;
  summary: string;
  defaultScope: string;
  lockedAll?: boolean;
  permissions: ModulePermRow[];
}

const INITIAL_ROLE_MATRIX: RoleConfig[] = [
  {
    role: "super_admin",
    name: "Quản trị hệ thống",
    summary: "Toàn quyền cấu hình & phân quyền",
    defaultScope: "Toàn công ty",
    lockedAll: true,
    permissions: [
      {
        moduleKey: "keys",
        label: "Danh sách Key khách hàng",
        tooltip: "Quản lý toàn bộ mã bản quyền đã cấp, import 2 bước và kiểm tra API hãng.",
        view: true,
        write: true,
        delete: true,
        exportDoc: true,
        special: true,
        specialTooltip: "Kiểm tra trực tiếp qua OpenAPI hãng (khi bật tích hợp)",
      },
      {
        moduleKey: "pool",
        label: "Kho dữ liệu Keys dự trữ",
        tooltip: "Nhập kho key dự trữ chưa gán khách hàng và xuất cấp FIFO.",
        view: true,
        write: true,
        delete: true,
        exportDoc: true,
        special: true,
        specialTooltip: "Xuất cấp tự động từ kho sang hợp đồng",
      },
      {
        moduleKey: "contracts",
        label: "Hợp đồng & Biên bản Nghị định 30",
        tooltip: "Quản lý hợp đồng, phát hành hoặc thu hồi Biên bản bàn giao / Giấy xác nhận.",
        view: true,
        write: true,
        delete: true,
        exportDoc: true,
        special: true,
        specialTooltip: "Phát hành mã QR xác thực & thu hồi biên bản đã ký",
      },
      {
        moduleKey: "customers",
        label: "Khách hàng & Tài khoản Cổng KH",
        tooltip: "Hồ sơ đơn vị theo MST và cấp/khóa tài khoản đăng nhập qlkh.cic.com.vn.",
        view: true,
        write: true,
        delete: true,
        exportDoc: true,
        special: true,
        specialTooltip: "Bật/khóa quyền đăng nhập Cổng Khách hàng",
      },
      {
        moduleKey: "products",
        label: "Sản phẩm & Danh mục thuộc tính",
        tooltip: "Khai báo phần mềm đa hãng, cơ chế tính hạn và link tải bộ cài.",
        view: true,
        write: true,
        delete: true,
        exportDoc: null,
        special: true,
        specialTooltip: "Cập nhật đường dẫn bộ cài chính hãng (Download Hub)",
      },
      {
        moduleKey: "system",
        label: "Email nhắc hạn, Kết nối ERP & Audit",
        tooltip: "Cấu hình mẫu email, lịch nhắc gia hạn, SMTP, OpenAPI và đồng bộ ERP.",
        view: true,
        write: true,
        delete: true,
        exportDoc: null,
        special: true,
        specialTooltip: "Thay đổi cấu hình kết nối & phân quyền nhân sự",
      },
    ],
  },
  {
    role: "license_operator",
    name: "Chuyên viên bản quyền",
    summary: "Cấp Key, Kho Key & Biên bản NĐ30",
    defaultScope: "Toàn công ty",
    permissions: [
      {
        moduleKey: "keys",
        label: "Danh sách Key khách hàng",
        tooltip: "Quản lý toàn bộ mã bản quyền đã cấp, import 2 bước và kiểm tra API hãng.",
        view: true,
        write: true,
        delete: false,
        exportDoc: true,
        special: true,
        specialTooltip: "Kiểm tra trực tiếp qua OpenAPI hãng (khi bật tích hợp)",
      },
      {
        moduleKey: "pool",
        label: "Kho dữ liệu Keys dự trữ",
        tooltip: "Nhập kho key dự trữ chưa gán khách hàng và xuất cấp FIFO.",
        view: true,
        write: true,
        delete: false,
        exportDoc: true,
        special: true,
        specialTooltip: "Xuất cấp tự động từ kho sang hợp đồng",
      },
      {
        moduleKey: "contracts",
        label: "Hợp đồng & Biên bản Nghị định 30",
        tooltip: "Quản lý hợp đồng, phát hành hoặc thu hồi Biên bản bàn giao / Giấy xác nhận.",
        view: true,
        write: true,
        delete: false,
        exportDoc: true,
        special: true,
        specialTooltip: "Phát hành Biên bản bàn giao PDF/Word kèm QR",
      },
      {
        moduleKey: "customers",
        label: "Khách hàng & Tài khoản Cổng KH",
        tooltip: "Hồ sơ đơn vị theo MST và cấp/khóa tài khoản đăng nhập qlkh.cic.com.vn.",
        view: true,
        write: true,
        delete: false,
        exportDoc: true,
        special: true,
        specialTooltip: "Cấp/mở khóa tài khoản Cổng Khách hàng",
      },
      {
        moduleKey: "products",
        label: "Sản phẩm & Danh mục thuộc tính",
        tooltip: "Khai báo phần mềm đa hãng, cơ chế tính hạn và link tải bộ cài.",
        view: true,
        write: true,
        delete: false,
        exportDoc: null,
        special: true,
        specialTooltip: "Cập nhật đường dẫn bộ cài chính hãng",
      },
      {
        moduleKey: "system",
        label: "Email nhắc hạn, Kết nối ERP & Audit",
        tooltip: "Cấu hình mẫu email, lịch nhắc gia hạn, SMTP, OpenAPI và đồng bộ ERP.",
        view: true,
        write: false,
        delete: false,
        exportDoc: null,
        special: false,
        specialTooltip: "Chỉ Quản trị hệ thống được sửa kết nối SMTP/ERP",
      },
    ],
  },
  {
    role: "sales_viewer",
    name: "Kinh doanh (Tra cứu)",
    summary: "Tra cứu theo đơn vị & tải Giấy XN",
    defaultScope: "Theo Trung tâm / Chi nhánh",
    permissions: [
      {
        moduleKey: "keys",
        label: "Danh sách Key khách hàng",
        tooltip: "Xem trạng thái bản quyền & thời hạn sắp hết để chủ động chăm sóc gia hạn.",
        view: true,
        write: false,
        delete: false,
        exportDoc: true,
        special: false,
        specialTooltip: "Chỉ xem trạng thái, không sửa mã Key gốc",
      },
      {
        moduleKey: "pool",
        label: "Kho dữ liệu Keys dự trữ",
        tooltip: "Kho dự trữ nội bộ dành cho bộ phận cấp phát.",
        view: false,
        write: false,
        delete: false,
        exportDoc: false,
        special: false,
        specialTooltip: "Không truy cập kho Key dự trữ",
      },
      {
        moduleKey: "contracts",
        label: "Hợp đồng & Biên bản Nghị định 30",
        tooltip: "Tra cứu hợp đồng phụ trách và tải Giấy xác nhận gửi khách hàng dự thầu.",
        view: true,
        write: false,
        delete: false,
        exportDoc: true,
        special: false,
        specialTooltip: "Được tải bản PDF Giấy xác nhận đã phát hành",
      },
      {
        moduleKey: "customers",
        label: "Khách hàng & Tài khoản Cổng KH",
        tooltip: "Xem danh bạ doanh nghiệp và người liên hệ IT phụ trách.",
        view: true,
        write: false,
        delete: false,
        exportDoc: false,
        special: false,
        specialTooltip: "Chỉ tra cứu thông tin khách hàng",
      },
      {
        moduleKey: "products",
        label: "Sản phẩm & Danh mục thuộc tính",
        tooltip: "Xem danh mục phần mềm đang phân phối.",
        view: true,
        write: false,
        delete: false,
        exportDoc: null,
        special: false,
        specialTooltip: "Chỉ tra cứu danh mục sản phẩm",
      },
      {
        moduleKey: "system",
        label: "Email nhắc hạn, Kết nối ERP & Audit",
        tooltip: "Cấu hình hệ thống dành riêng cho Quản trị viên.",
        view: false,
        write: false,
        delete: false,
        exportDoc: null,
        special: false,
        specialTooltip: "Không có quyền truy cập cấu hình hệ thống",
      },
    ],
  },
];

function PermSwitch({
  checked,
  disabled,
  onCheckedChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (val: boolean) => void;
}) {
  return (
    <Switch.Root
      checked={checked}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-brand-600" : "bg-slate-200",
      )}
    >
      <Switch.Thumb
        className={cn(
          "block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-0.5",
        )}
      />
    </Switch.Root>
  );
}

export function RbacPermissionMatrix({
  roleCounts,
}: {
  roleCounts: Record<AdminRole, number>;
}) {
  const [roles, setRoles] = React.useState<RoleConfig[]>(INITIAL_ROLE_MATRIX);
  const [selectedRole, setSelectedRole] = React.useState<AdminRole>("license_operator");

  const activeConfig = roles.find((r) => r.role === selectedRole) ?? roles[0]!;

  function togglePerm(
    moduleKey: string,
    field: "view" | "write" | "delete" | "exportDoc" | "special",
    nextVal: boolean,
  ) {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.role !== selectedRole || r.lockedAll) return r;
        return {
          ...r,
          permissions: r.permissions.map((row) =>
            row.moduleKey === moduleKey ? { ...row, [field]: nextVal } : row,
          ),
        };
      }),
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 4 Cols: Role List */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 lg:col-span-4">
        <div className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Nhóm vai trò hệ thống
        </div>

        {roles.map((r) => {
          const active = r.role === selectedRole;
          return (
            <button
              key={r.role}
              type="button"
              onClick={() => setSelectedRole(r.role)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors",
                active
                  ? "border-brand-500 bg-brand-50/70"
                  : "border-slate-200 bg-white hover:border-slate-300",
              )}
            >
              <div>
                <div
                  className={cn(
                    "text-[13px] font-bold",
                    active ? "text-brand-700" : "text-slate-900",
                  )}
                >
                  {r.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{r.summary}</div>
              </div>
              <span
                className={cn(
                  "shrink-0 text-xs font-semibold",
                  active ? "text-brand-600" : "text-slate-400",
                )}
              >
                {String(roleCounts[r.role] ?? 0).padStart(2, "0")} người
              </span>
            </button>
          );
        })}
      </div>

      {/* Right 8 Cols: Granular Permission Matrix */}
      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center">
              <h2 className="text-[17px] font-bold text-slate-900">
                {activeConfig.name}
              </h2>
              <InfoTooltip
                content={
                  activeConfig.lockedAll
                    ? "Vai trò Quản trị hệ thống luôn giữ toàn quyền để tránh khóa hệ thống."
                    : "Bật/tắt quyền chi tiết theo từng phân hệ, áp dụng ngay cho các nhân sự thuộc vai trò này."
                }
              />
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Phạm vi dữ liệu mặc định:{" "}
              <strong className="text-slate-800">{activeConfig.defaultScope}</strong>
            </div>
          </div>

          {!activeConfig.lockedAll && (
            <button
              type="button"
              onClick={() =>
                toast.success(`Đã lưu ma trận phân quyền cho vai trò "${activeConfig.name}".`)
              }
              className="btn-primary-cic"
            >
              Lưu ma trận quyền
            </button>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/80">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-500">Phân hệ nghiệp vụ</th>
                <th className="cic-grid-th w-20 text-center text-slate-500">Xem</th>
                <th className="cic-grid-th w-24 text-center text-slate-500">Tạo & Sửa</th>
                <th className="cic-grid-th w-24 text-center text-slate-500">Xóa / Hủy</th>
                <th className="cic-grid-th w-28 text-center text-slate-500">Xuất / In</th>
                <th className="cic-grid-th w-28 text-center text-slate-500">
                  <span className="inline-flex items-center justify-center">
                    Đặc thù
                    <InfoTooltip content="Các quyền nghiệp vụ nâng cao như kiểm tra OpenAPI hãng, xuất cấp FIFO, phát hành QR Nghị định 30." />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {activeConfig.permissions.map((row) => (
                <tr key={row.moduleKey}>
                  <td className="cic-grid-cell font-semibold text-slate-800">
                    <span className="inline-flex items-center">
                      {row.label}
                      <InfoTooltip content={row.tooltip} />
                    </span>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="flex justify-center">
                      <PermSwitch
                        checked={row.view}
                        disabled={activeConfig.lockedAll}
                        onCheckedChange={(v) => togglePerm(row.moduleKey, "view", v)}
                      />
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="flex justify-center">
                      <PermSwitch
                        checked={row.write}
                        disabled={activeConfig.lockedAll}
                        onCheckedChange={(v) => togglePerm(row.moduleKey, "write", v)}
                      />
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="flex justify-center">
                      <PermSwitch
                        checked={row.delete}
                        disabled={activeConfig.lockedAll}
                        onCheckedChange={(v) => togglePerm(row.moduleKey, "delete", v)}
                      />
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="flex justify-center">
                      {row.exportDoc === null ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <PermSwitch
                          checked={row.exportDoc}
                          disabled={activeConfig.lockedAll}
                          onCheckedChange={(v) => togglePerm(row.moduleKey, "exportDoc", v)}
                        />
                      )}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="flex items-center justify-center gap-1">
                      <PermSwitch
                        checked={row.special}
                        disabled={activeConfig.lockedAll}
                        onCheckedChange={(v) => togglePerm(row.moduleKey, "special", v)}
                      />
                      <InfoTooltip content={row.specialTooltip} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

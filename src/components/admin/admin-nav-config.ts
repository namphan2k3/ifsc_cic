import {
  LayoutDashboard,
  KeyRound,
  Archive,
  FileSpreadsheet,
  FileCheck2,
  Wrench,
  Building2,
  UserCheck,
  Package,
  Tags,
  Mail,
  BellRing,
  Send,
  ShieldCheck,
  Settings2,
  History,
  type LucideIcon,
} from "lucide-react";
import type { AdminRole } from "@/lib/auth/admin-session";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  allowedRoles?: readonly AdminRole[];
}

export interface AdminNavGroup {
  groupTitle: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    groupTitle: "Điều hành",
    items: [
      { label: "Tổng quan", href: "/admin", icon: LayoutDashboard },
    ],
  },
  {
    groupTitle: "Quản lý Bản quyền",
    items: [
      { label: "Danh sách Key KH", href: "/admin/customer-keys", icon: KeyRound },
      {
        label: "Kho dữ liệu Keys",
        href: "/admin/key-pool",
        icon: Archive,
        allowedRoles: ["super_admin", "license_operator"],
      },
      { label: "Hợp đồng / Đợt cấp", href: "/admin/contracts", icon: FileSpreadsheet },
      { label: "Biên bản & Giấy XN", href: "/admin/handover-docs", icon: FileCheck2 },
      {
        label: "Yêu cầu Hỗ trợ",
        href: "/admin/support-requests",
        icon: Wrench,
      },
    ],
  },
  {
    groupTitle: "Khách hàng & Portal",
    items: [
      { label: "Danh sách Khách hàng", href: "/admin/customers", icon: Building2 },
      {
        label: "Tài khoản Cổng KH",
        href: "/admin/portal-accounts",
        icon: UserCheck,
        allowedRoles: ["super_admin", "license_operator"],
      },
    ],
  },
  {
    groupTitle: "Sản phẩm & Danh mục",
    items: [
      {
        label: "Sản phẩm Phần mềm",
        href: "/admin/products",
        icon: Package,
        allowedRoles: ["super_admin", "license_operator"],
      },
      {
        label: "Danh mục Thuộc tính",
        href: "/admin/catalogs",
        icon: Tags,
        allowedRoles: ["super_admin", "license_operator"],
      },
    ],
  },
  {
    groupTitle: "Email & Cảnh báo",
    items: [
      {
        label: "Mẫu Email thông báo",
        href: "/admin/email-templates",
        icon: Mail,
        allowedRoles: ["super_admin"],
      },
      {
        label: "Cấu hình Lịch nhắc",
        href: "/admin/alert-rules",
        icon: BellRing,
        allowedRoles: ["super_admin"],
      },
      {
        label: "Lịch sử gửi Email",
        href: "/admin/email-logs",
        icon: Send,
        allowedRoles: ["super_admin", "license_operator"],
      },
    ],
  },
  {
    groupTitle: "Quản trị Hệ thống",
    items: [
      {
        label: "Tài khoản & Phân quyền",
        href: "/admin/users",
        icon: ShieldCheck,
        allowedRoles: ["super_admin"],
      },
      {
        label: "Kết nối & Tích hợp",
        href: "/admin/integrations",
        icon: Settings2,
        allowedRoles: ["super_admin"],
      },
      {
        label: "Nhật ký Audit",
        href: "/admin/audit-logs",
        icon: History,
        allowedRoles: ["super_admin"],
      },
    ],
  },
];

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Quản trị hệ thống",
  license_operator: "Chuyên viên Bản quyền",
  sales_viewer: "Kinh doanh (Tra cứu)",
};

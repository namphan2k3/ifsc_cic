import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  CalendarClock,
  Download,
  Infinity as InfinityIcon,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { productsService } from "@/features/products/service";
import { customersService } from "@/features/customers/service";
import { adminUsersService } from "@/features/admin-users/service";

export default async function AdminDashboardOverviewPage() {
  const [products, customers, staff] = await Promise.all([
    productsService.listProducts({ status: "active" }),
    customersService.listCustomers(),
    adminUsersService.listUsers({ status: "active" }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="cic-page-title">Tổng quan Quản trị</h1>

      {/* 4 Clean CIC ERP KPI Cards (2x2 Mobile, 4 cols Desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="cic-kpi-card">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Sản phẩm phân phối</span>
            <Box className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            {products.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Quản lý</span>
              <Link
                href="/admin/products"
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
              >
                <span>Danh mục</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
              </Link>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-4/5 rounded-full bg-brand-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Khách hàng & Đơn vị</span>
            <Building2 className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            {customers.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Chuẩn hóa</span>
              <span className="font-semibold text-emerald-600">Theo MST</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-3/4 rounded-full bg-emerald-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Nhân sự hoạt động</span>
            <ShieldCheck className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            {staff.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Phân quyền</span>
              <Link
                href="/admin/users"
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
              >
                <span>3 vai trò</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
              </Link>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-full rounded-full bg-cyan-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Trạng thái vận hành</span>
            <Activity className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
          </div>
          <div className="text-2xl font-bold leading-none text-slate-900 sm:text-[28px] tabular-nums">
            100%
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Hệ thống</span>
              <span className="font-semibold text-emerald-600">Ổn định</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-full rounded-full bg-emerald-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Clean Products Table Card */}
      <section className="cic-surface-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">
            Danh mục Sản phẩm Phần mềm & Bộ cài đặt
          </h2>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
          >
            <span>Quản lý sản phẩm ({products.length})</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="cic-grid-table min-w-[680px]">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th w-14 text-left text-slate-500">STT</th>
                <th className="cic-grid-th w-48 text-left text-slate-500">Mã sản phẩm</th>
                <th className="cic-grid-th text-left text-slate-500">Phần mềm & Hãng sản xuất</th>
                <th className="cic-grid-th w-44 text-left text-slate-500">Cơ chế tính hạn</th>
                <th className="cic-grid-th w-44 text-left text-slate-500">Bộ cài & Hướng dẫn</th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {products.map((product, index) => (
                <tr key={product.id}>
                  <td className="cic-grid-cell text-slate-500 tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </td>
                  <td className="cic-grid-cell cic-grid-code text-slate-800">
                    {product.code}
                  </td>
                  <td className="cic-grid-cell">
                    <div className="cic-grid-strong text-slate-900">{product.name}</div>
                    <div className="cic-grid-sub text-slate-400">{product.vendorName}</div>
                  </td>
                  <td className="cic-grid-cell font-medium text-slate-700">
                    {product.expiryMode === "vendor_api" ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>OpenAPI hãng</span>
                      </span>
                    ) : product.expiryMode === "fixed_months" ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 tabular-nums">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                        <span>Theo gói ({product.defaultDurationMonths ?? 12} tháng)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                        <InfinityIcon className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                        <span>Vĩnh viễn</span>
                      </span>
                    )}
                  </td>
                  <td className="cic-grid-cell text-slate-600">
                    <div className="flex items-center gap-3 text-xs font-medium">
                      {product.installerUrl ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Bộ cài</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Chưa có</span>
                      )}
                      {product.guideUrl ? (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>HDSD</span>
                        </span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

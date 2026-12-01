import Link from "next/link";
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

      {/* 4 Clean CIC ERP KPI Cards (Zero badge/icon clutter, unified Inter font) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="cic-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Sản phẩm đang phân phối
          </div>
          <div className="text-[28px] font-bold leading-none text-slate-900">
            {products.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Cơ chế quản lý</span>
              <span className="font-semibold text-slate-700">Đa hãng</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-4/5 rounded-full bg-brand-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Khách hàng & Đơn vị
          </div>
          <div className="text-[28px] font-bold leading-none text-slate-900">
            {customers.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Chuẩn hóa dữ liệu</span>
              <span className="font-semibold text-emerald-600">Theo MST</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-3/4 rounded-full bg-emerald-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Nhân sự nội bộ hoạt động
          </div>
          <div className="text-[28px] font-bold leading-none text-slate-900">
            {staff.length}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Phân quyền</span>
              <Link href="/admin/users" className="font-semibold text-brand-600 hover:underline">
                3 nhóm vai trò →
              </Link>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-full rounded-full bg-cyan-500" />
            </div>
          </div>
        </div>

        <div className="cic-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Trạng thái hệ thống
          </div>
          <div className="text-[28px] font-bold leading-none text-slate-900">
            100%
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Schema cô lập</span>
              <span className="font-semibold text-slate-700">cic_license</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-full rounded-full bg-emerald-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Clean Products Table Card */}
      <section className="cic-surface-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900">
              Danh mục Sản phẩm Phần mềm & Bộ cài đặt
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Các phần mềm đang cấu hình sẵn cơ chế tính hạn và hướng dẫn kích hoạt
            </p>
          </div>
          <span className="text-xs font-medium text-slate-400">
            Tổng: {products.length} sản phẩm
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200/80">
          <table className="cic-grid-table">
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
                  <td className="cic-grid-cell text-slate-500">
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
                    {product.expiryMode === "vendor_api"
                      ? "Đồng bộ OpenAPI hãng"
                      : product.expiryMode === "fixed_months"
                        ? `Theo gói (${product.defaultDurationMonths ?? 12} tháng)`
                        : "Bản quyền vĩnh viễn"}
                  </td>
                  <td className="cic-grid-cell text-slate-600">
                    {product.installerUrl ? (
                      <span className="font-medium text-emerald-600">● Đủ bộ cài & HD</span>
                    ) : (
                      <span className="text-slate-500">● Có tài liệu HD</span>
                    )}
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

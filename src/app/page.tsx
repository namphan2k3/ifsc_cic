import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { siteConfig } from "@/config/site";

export default function GatewayPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-3">
        <Image
          src="/images/cic-logo.png"
          alt={siteConfig.companyFullName}
          width={160}
          height={96}
          priority
          className="h-9 w-auto object-contain"
        />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Hệ thống Quản lý Bản quyền Phần mềm CIC
        </h1>
        <p className="text-sm text-slate-500">{siteConfig.companyFullName}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Link
          href="/admin"
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors hover:border-brand-300"
        >
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-brand-600">
              Web Quản trị Nội bộ CIC
            </h2>
            <p className="text-[13px] leading-relaxed text-slate-600">
              Quản lý danh mục phần mềm, khách hàng, hợp đồng, bàn giao mã Key,
              xuất biên bản chuẩn Nghị định 30 và nhắc hạn tự động.
            </p>
          </div>
          <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600">
            Vào cổng Quản trị (/admin)
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        <Link
          href="/portal"
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors hover:border-brand-300"
        >
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-brand-600">
              Cổng IT Khách hàng (qlkh.cic.com.vn)
            </h2>
            <p className="text-[13px] leading-relaxed text-slate-600">
              Đăng nhập nhanh bằng OTP 6 số, tải bộ cài chính hãng, cập nhật phân
              bổ máy tính, địa chỉ MAC và quản lý phần mềm nội bộ.
            </p>
          </div>
          <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600">
            Vào Cổng Khách hàng (/portal)
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      </div>
    </main>
  );
}

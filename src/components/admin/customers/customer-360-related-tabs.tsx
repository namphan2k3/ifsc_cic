"use client";

import Link from "next/link";
import { FileText, KeyRound, UserCheck } from "lucide-react";
import type { CustomerContact } from "@/features/customer-contacts/schema";

interface Customer360RelatedTabsProps {
  activeTab: "keys" | "portal";
  contacts: CustomerContact[];
}

export function Customer360RelatedTabs({
  activeTab,
  contacts,
}: Customer360RelatedTabsProps) {
  if (activeTab === "keys") {
    return (
      <div className="cic-form-section space-y-3 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <KeyRound className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <div className="text-sm font-bold text-slate-900">
          Danh sách bản quyền của đơn vị
        </div>
        <p className="mx-auto max-w-sm text-xs text-slate-500">
          Dữ liệu mã bản quyền chi tiết sẽ tự động đổ về đây khi hoàn tất phân hệ Cấp Key ở Phase 3.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="cic-form-section space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
            <UserCheck className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
            <span>Tài khoản Cổng Khách hàng ({contacts.length})</span>
          </div>
          <Link
            href="/admin/portal-accounts"
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Quản lý tập trung →
          </Link>
        </div>

        {contacts.length === 0 ? (
          <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">
            Đơn vị này chưa có tài khoản đầu mối IT đăng nhập Portal.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{c.fullName}</div>
                  <div className="truncate text-slate-500">
                    {c.email}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </div>
                </div>
                <span
                  className={
                    c.canLogin && c.isActive
                      ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                      : "shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                  }
                >
                  {c.canLogin && c.isActive ? "Đang hoạt động" : "Tạm khóa"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="cic-form-section flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-600">
          <FileText className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
          <span>Hợp đồng & Đợt cấp Key của đơn vị</span>
        </div>
        <Link
          href="/admin/contracts"
          className="text-xs font-semibold text-brand-600 hover:underline"
        >
          Mở Hợp đồng →
        </Link>
      </div>
    </div>
  );
}

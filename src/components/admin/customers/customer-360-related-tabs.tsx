"use client";

import Link from "next/link";
import { FileText, KeyRound, UserCheck } from "lucide-react";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import {
  CONTRACT_STATUS_LABELS,
  type ContractListItem,
} from "@/features/contracts/schema";
import {
  VENDOR_STATUS_LABELS,
  type LicenseKeyListItem,
} from "@/features/license-keys/schema";

interface Customer360RelatedTabsProps {
  activeTab: "keys" | "portal";
  contacts: CustomerContact[];
  contracts: ContractListItem[];
  licenseKeys: LicenseKeyListItem[];
}

export function Customer360RelatedTabs({
  activeTab,
  contacts,
  contracts,
  licenseKeys,
}: Customer360RelatedTabsProps) {
  if (activeTab === "keys") {
    return (
      <div className="cic-form-section space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
            <KeyRound className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
            <span>Bản quyền đang sở hữu ({licenseKeys.length})</span>
          </div>
          <Link
            href="/admin/customer-keys"
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Mở danh sách Key →
          </Link>
        </div>

        {licenseKeys.length === 0 ? (
          <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">
            Đơn vị này chưa được cấp bản quyền phần mềm nào.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {licenseKeys.map((row) => (
              <div
                key={row.key.id}
                className="flex items-start justify-between gap-2 px-3.5 py-2.5 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900">
                    {row.key.keyCode}
                  </div>
                  <div className="truncate text-slate-500">
                    {row.productName}
                    {row.contractCode ? ` · ${row.contractCode}` : " · Cấp lẻ / Demo"}
                  </div>
                  {row.key.pcName ? (
                    <div className="text-[11px] text-slate-400">
                      Máy: {row.key.pcName}
                      {row.key.endUserName ? ` (${row.key.endUserName})` : ""}
                    </div>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {VENDOR_STATUS_LABELS[row.key.vendorStatus]}
                </span>
              </div>
            ))}
          </div>
        )}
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

      <div className="cic-form-section space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
            <FileText className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
            <span>Hợp đồng &amp; Đợt cấp Key ({contracts.length})</span>
          </div>
          <Link
            href="/admin/contracts"
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Mở Hợp đồng →
          </Link>
        </div>

        {contracts.length === 0 ? (
          <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">
            Chưa phát sinh hợp đồng phần mềm nào cho đơn vị này.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {contracts.map((row) => (
              <div
                key={row.contract.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">
                    {row.contract.contractCode}
                  </div>
                  <div className="text-slate-500">
                    Đã cấp {row.totalIssued}/{row.totalQuantity} bản quyền ·{" "}
                    {row.contract.docsCount} văn bản NĐ 30
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {CONTRACT_STATUS_LABELS[row.contract.contractStatus]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

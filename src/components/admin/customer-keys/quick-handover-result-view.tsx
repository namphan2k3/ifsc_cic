"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Mail,
  Printer,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import type { QuickHandoverResult } from "@/features/quick-handover/schema";

interface QuickHandoverResultViewProps {
  result: QuickHandoverResult;
  onStartAnother: () => void;
}

export function QuickHandoverResultView({
  result,
  onStartAnother,
}: QuickHandoverResultViewProps) {
  async function handleCopyKey(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Đã sao chép mã Key.");
    } catch {
      toast.error("Không thể sao chép tự động.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
            strokeWidth={1.75}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-[14px] font-bold text-emerald-950">
              Hoàn tất bàn giao {result.issuedKeys.length} bản quyền cho{" "}
              {result.customer.companyName}
            </h3>
            <p className="text-[12.5px] text-emerald-800">
              Hợp đồng{" "}
              <span className="font-semibold">
                {result.contract.contract.contractCode}
              </span>{" "}
              (đã cấp {result.contract.totalIssued}/{result.contract.totalQuantity}{" "}
              Key) đã được đồng bộ cùng Kho dữ liệu Keys.
            </p>
          </div>
        </div>
      </div>

      {/* Handover Document Card */}
      {result.handoverDoc ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileCheck2
                className="h-5 w-5 text-brand-600"
                strokeWidth={1.75}
              />
              <div>
                <div className="text-[13px] font-bold text-slate-900">
                  Biên bản số {result.handoverDoc.doc.docNumber}
                </div>
                <div className="text-[12px] text-slate-500 tabular-nums">
                  Mã QR xác thực: {result.handoverDoc.doc.verificationCode}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/admin/handover-docs/${result.handoverDoc.doc.id}/docx`}
                className="btn-secondary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                <span>Tải Word (.docx)</span>
              </a>
              <Link
                href={`/admin/handover-docs?docId=${result.handoverDoc.doc.id}`}
                className="btn-primary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
              >
                <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Xem &amp; In A4</span>
              </Link>
              <Link
                href={`/verify/${result.handoverDoc.doc.verificationCode}`}
                target="_blank"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Trang QR</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Portal & Email status */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
            <span>Cổng Khách hàng</span>
          </div>
          {result.portalContact ? (
            <div className="mt-1.5 space-y-1 text-[12.5px]">
              <div className="font-semibold text-slate-900">
                {result.portalContact.fullName}
              </div>
              <div className="text-slate-600">{result.portalContact.email}</div>
              <div className="text-[11.5px] font-medium text-emerald-700">
                {result.portalAction === "created_new"
                  ? "Đã mở tài khoản Portal mới"
                  : result.portalAction === "reactivated_existing"
                    ? "Đã kích hoạt lại tài khoản (giữ mật khẩu cũ)"
                    : "Đã giữ nguyên mật khẩu hiện tại của khách"}
              </div>
            </div>
          ) : (
            <div className="mt-1.5 text-[12.5px] text-slate-500">
              Không thay đổi tài khoản Portal trong đợt này.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Mail className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
            <span>Thông báo Email</span>
          </div>
          <p className="mt-1.5 text-[12.5px] text-slate-700">
            {result.emailQueue.message}
          </p>
        </div>
      </div>

      {/* Issued Keys List */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Danh sách {result.issuedKeys.length} mã bản quyền đã bàn giao
        </div>
        <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
          {result.issuedKeys.map((row) => (
            <div
              key={row.key.id}
              className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px] tabular-nums"
            >
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900">
                  {row.key.keyCode}
                </div>
                <div className="truncate text-[11.5px] text-slate-500">
                  {row.productName}
                  {row.key.version ? ` · v${row.key.version}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyKey(row.key.keyCode)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
                aria-label="Sao chép mã Key"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onStartAnother}
          className="btn-secondary-cic inline-flex items-center gap-1.5 text-[12.5px]"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Bàn giao đợt tiếp theo</span>
        </button>
      </div>
    </div>
  );
}

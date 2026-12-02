"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  FileCheck2,
  Headphones,
  KeyRound,
  MonitorOff,
  PhoneCall,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { portalHref } from "@/lib/portal-href";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { PortalOverviewData } from "@/features/portal-workspace/schema";

interface PortalOverviewClientProps {
  overview: PortalOverviewData;
  useShortPortalPaths: boolean;
}

function formatDateVn(iso: string | null): string {
  if (!iso) return "Vĩnh viễn";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function PortalOverviewClient({
  overview,
  useShortPortalPaths,
}: PortalOverviewClientProps) {
  const { customer, kpis, expiringOrExpiredKeys, unassignedKeys, downloadHub, handoverDocs } =
    overview;

  const toHref = (path: string) => portalHref(path, useShortPortalPaths);

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Tổng quan Bản quyền</span>
          <InfoTooltip content="Theo dõi nhanh bản quyền CIC, máy trạm chưa khai báo, tải bộ cài chính hãng và hồ sơ pháp lý Nghị định 30 của đơn vị." />
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={toHref("/portal/support")}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Headphones className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Gửi yêu cầu hỗ trợ</span>
          </Link>
          <Link
            href={toHref("/portal/cic-keys")}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <span>Mở danh sách Key CIC</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      {/* 4 Clickable KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        <Link
          href={toHref("/portal/cic-keys")}
          className="cic-kpi-glow-orange group rounded-xl border border-slate-200 bg-white p-4 transition-[border-color,box-shadow] duration-150"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Bản quyền CIC hiệu lực</span>
            <KeyRound className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.activeKeysCount}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12px]">
            <span className="text-slate-500">
              {kpis.activeContractsCount} hợp đồng đang cấp
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
              <span>Xem tất cả</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </div>
        </Link>

        <Link
          href={`${toHref("/portal/cic-keys")}?unassigned=1`}
          className="cic-kpi-glow-orange group rounded-xl border border-slate-200 bg-white p-4 transition-[border-color,box-shadow] duration-150"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Chưa khai báo máy trạm</span>
            <MonitorOff className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.unassignedKeysCount}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12px]">
            <span className="text-slate-500">Chưa điền Tên máy / MAC</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
              <span>Gán máy</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </div>
        </Link>

        <Link
          href={`${toHref("/portal/cic-keys")}?status=expiring_soon`}
          className="cic-kpi-glow-amber group rounded-xl border border-slate-200 bg-white p-4 transition-[border-color,box-shadow] duration-150"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Sắp hết hạn (≤ 30 ngày)</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.expiringSoonCount}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12px]">
            <span className="text-amber-700">Cần theo dõi gia hạn</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
              <span>Gia hạn</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </div>
        </Link>

        <Link
          href={toHref("/portal/support")}
          className="cic-kpi-glow-sky group rounded-xl border border-slate-200 bg-white p-4 transition-[border-color,box-shadow] duration-150"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Yêu cầu hỗ trợ đang mở</span>
            <Headphones className="h-4 w-4 text-sky-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.openSupportCount}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12px]">
            <span className="text-slate-500">Đổi máy / Gia hạn</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-brand-600">
              <span>Theo dõi</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </div>
        </Link>
      </div>

      {/* 2 Compact Actionable Tables ("Cần xử lý ngay") */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-[14px] font-bold text-slate-900">
              Bản quyền sắp hết hạn / Đã hết hạn
            </h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 tabular-nums">
              {expiringOrExpiredKeys.length} cần lưu ý
            </span>
          </div>
          {expiringOrExpiredKeys.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-slate-500">
              Toàn bộ bản quyền của đơn vị đang còn hạn dài.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 tabular-nums">
              {expiringOrExpiredKeys.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-slate-900">
                      {item.productName}
                    </div>
                    <div className="truncate text-[12px] text-slate-500">
                      {item.keyCode}
                      {item.pcName ? ` · ${item.pcName}` : ""}
                      {item.endUserName ? ` (${item.endUserName})` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.effectiveStatus === "expired"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {item.effectiveStatus === "expired"
                          ? "Đã hết hạn"
                          : item.daysRemaining !== null
                            ? `Còn ${item.daysRemaining} ngày`
                            : "Sắp hết hạn"}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateVn(item.expiredAt)}
                      </div>
                    </div>
                    <Link
                      href={`${toHref("/portal/support")}?new=1&type=renewal_quote&keyId=${item.id}`}
                      className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-brand-700 hover:bg-brand-100"
                    >
                      Yêu cầu gia hạn
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-[14px] font-bold text-slate-900">
              Key trống chưa khai báo máy
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
              {unassignedKeys.length} chờ gán
            </span>
          </div>
          {unassignedKeys.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-slate-500">
              Tất cả bản quyền CIC đã được khai báo tên máy trạm đầy đủ.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 tabular-nums">
              {unassignedKeys.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-slate-900">
                      {item.productName}
                    </div>
                    <div className="truncate text-[12px] text-slate-500">
                      {item.keyCode}
                      {item.contractCode ? ` · ${item.contractCode}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`${toHref("/portal/cic-keys")}?unassigned=1&focusKey=${item.id}`}
                      className="btn-secondary-cic h-7 px-2.5 text-[11.5px]"
                    >
                      Gán máy
                    </Link>
                    <Link
                      href={`${toHref("/portal/cic-keys")}?checkinKey=${item.id}`}
                      className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11.5px] font-semibold text-brand-700 hover:bg-brand-100"
                    >
                      Tạo link
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-col: Download Hub Mini + Handover Docs & CIC Contacts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="inline-flex items-center gap-1.5 text-[14px] font-bold text-slate-900">
              <span>Bộ cài &amp; Hướng dẫn kích hoạt chính hãng</span>
              <InfoTooltip content="Chỉ hiển thị đúng các phần mềm mà đơn vị đang sở hữu bản quyền từ CIC." />
            </h2>
            <span className="text-[11.5px] text-slate-400 tabular-nums">
              {downloadHub.length} phần mềm
            </span>
          </div>
          <div className="space-y-2.5 p-4">
            {downloadHub.length === 0 ? (
              <div className="py-4 text-center text-[12.5px] text-slate-500">
                Chưa có sản phẩm nào được bàn giao.
              </div>
            ) : (
              downloadHub.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-slate-900">
                      {item.productName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 tabular-nums">
                      <span>{item.vendorName}</span>
                      <span>·</span>
                      <span>{item.keyCount} bản quyền</span>
                      {item.deactivationNote ? (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <span>Lưu ý đổi máy</span>
                            <InfoTooltip content={item.deactivationNote} />
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.guideUrl ? (
                      <a
                        href={item.guideUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                        <span>Hướng dẫn</span>
                      </a>
                    ) : null}
                    {item.installerUrl ? (
                      <a
                        href={item.installerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Tải bộ cài</span>
                      </a>
                    ) : (
                      <span className="text-[11.5px] text-slate-400">Liên hệ CIC</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-[14px] font-bold text-slate-900">
              Hồ sơ pháp lý NĐ 30 &amp; Đầu mối CIC
            </h2>
            <span className="text-[11.5px] text-slate-400 tabular-nums">
              {handoverDocs.length} văn bản hiệu lực
            </span>
          </div>
          <div className="space-y-3 p-4">
            {handoverDocs.length === 0 ? (
              <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-3.5 py-4 text-center text-[12.5px] text-slate-500">
                Chưa có Biên bản bàn giao hoặc Giấy xác nhận nào được phát hành.
              </div>
            ) : (
              <div className="space-y-2">
                {handoverDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-2.5 tabular-nums"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900">
                        <FileCheck2
                          className="h-4 w-4 shrink-0 text-brand-600"
                          strokeWidth={1.75}
                        />
                        <span className="truncate">
                          {doc.docNumber} ·{" "}
                          {doc.docType === "handover_minute"
                            ? "Biên bản bàn giao"
                            : "Giấy xác nhận"}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11.5px] text-slate-500">
                        {doc.contractCode ? `${doc.contractCode} · ` : ""}
                        Ngày lập: {formatDateVn(doc.issueDate)} · QR: {doc.verificationCode}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/verify/${encodeURIComponent(doc.verificationCode)}`}
                        target="_blank"
                        className="btn-secondary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
                      >
                        <ExternalLink className="h-3 w-3 text-slate-500" strokeWidth={1.75} />
                        <span>Trang QR</span>
                      </Link>
                      <a
                        href={`/api/portal/handover-docs/${doc.id}/docx`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-[11.5px] font-semibold text-brand-700 hover:bg-brand-100"
                      >
                        <Download className="h-3 w-3" strokeWidth={1.75} />
                        <span>Tải Word</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Đầu mối kinh doanh CIC phụ trách
                </div>
                <div className="mt-0.5 text-[12.5px] font-semibold text-slate-900">
                  {customer.saleOwnerName ?? "Trung tâm Giải pháp Phần mềm CIC"}
                  {customer.saleOwnerEmail ? ` · ${customer.saleOwnerEmail}` : ""}
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Hotline kỹ thuật
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-bold text-brand-600">
                  <PhoneCall className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{siteConfig.contact.hotline}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

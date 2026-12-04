"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  Eye,
  Lock,
  Search,
  Settings2,
} from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  AUDIT_ACTOR_TYPE_LABELS,
  AUDIT_ENTITY_LABELS,
  type AuditActorType,
  type AuditLog,
} from "@/features/audit-logs/schema";
import { AuditLogDetailDrawer } from "./audit-log-detail-drawer";

interface AdminAuditLogsClientProps {
  initialLogs: AuditLog[];
}

const ACTOR_BADGE_CLASS: Record<AuditActorType, string> = {
  admin: "bg-brand-50 text-brand-700",
  portal: "bg-sky-50 text-sky-700",
  system: "bg-slate-100 text-slate-600",
};

function formatDateTimeVn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function toVietnamDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function AdminAuditLogsClient({
  initialLogs,
}: AdminAuditLogsClientProps) {
  const [search, setSearch] = React.useState("");
  const [actorFilter, setActorFilter] = React.useState<AuditActorType | "all">(
    "all",
  );
  const [entityFilter, setEntityFilter] = React.useState<string>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [detailTarget, setDetailTarget] = React.useState<AuditLog | null>(null);

  const entityTypes = React.useMemo(() => {
    const set = new Set<string>(Object.keys(AUDIT_ENTITY_LABELS));
    for (const row of initialLogs) set.add(row.entityType);
    return Array.from(set);
  }, [initialLogs]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialLogs.filter((row) => {
      if (actorFilter !== "all" && row.actorType !== actorFilter) return false;
      if (entityFilter !== "all" && row.entityType !== entityFilter) return false;
      if (dateFrom && toVietnamDate(row.createdAt) < dateFrom) return false;
      if (dateTo && toVietnamDate(row.createdAt) > dateTo) return false;
      if (q) {
        const hay = [
          row.actorName ?? "",
          row.action,
          row.entityType,
          row.entityId ?? "",
          row.ipAddress ?? "",
          JSON.stringify(row.diffSummary),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialLogs, search, actorFilter, entityFilter, dateFrom, dateTo]);

  const pagination = usePagination(filtered, { defaultPageSize: 20 });

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams();
    if (actorFilter !== "all") params.set("actorType", actorFilter);
    if (entityFilter !== "all") params.set("entityType", entityFilter);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (search.trim()) params.set("search", search.trim());
    const qs = params.toString();
    return `/api/admin/audit-logs/export${qs ? `?${qs}` : ""}`;
  }, [actorFilter, entityFilter, dateFrom, dateTo, search]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="cic-page-title inline-flex items-center gap-1.5">
          <span>Nhật ký Kiểm toán (Audit Logs)</span>
          <InfoTooltip content="Ghi vết bất biến mọi thao tác quản trị, đăng nhập, cấp/thu hồi bản quyền, phát hành văn bản NĐ 30 và thay đổi cấu hình hệ thống. Tự động che mọi trường mật khẩu/token/secret và chỉ cho phép tra cứu, xuất CSV đối soát." />
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/integrations" className="btn-secondary-cic">
            <Settings2 className="h-4 w-4 text-slate-500" strokeWidth={1.75} />
            <span>Kết nối &amp; Tích hợp</span>
          </Link>
          <a
            href={exportHref}
            className="btn-primary-cic"
            data-testid="export-audit-csv-btn"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span>Xuất CSV đối soát</span>
          </a>
        </div>
      </div>

      {/* Main Card */}
      <div className="cic-surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.75} />
            <span>
              Chế độ chỉ đọc (Immutable) · Hiển thị{" "}
              <strong className="text-slate-900 tabular-nums">
                {filtered.length}
              </strong>{" "}
              / {initialLogs.length} bản ghi
            </span>
          </span>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo người thao tác, hành động, mã đối tượng, IP..."
              className="input-cic pl-9"
              data-testid="audit-search-input"
            />
          </div>

          <select
            value={actorFilter}
            onChange={(e) =>
              setActorFilter(e.target.value as AuditActorType | "all")
            }
            className="input-cic"
            aria-label="Lọc theo phân hệ"
            data-testid="audit-actor-filter"
          >
            <option value="all">Mọi phân hệ</option>
            {(Object.keys(AUDIT_ACTOR_TYPE_LABELS) as AuditActorType[]).map((k) => (
              <option key={k} value={k}>
                {AUDIT_ACTOR_TYPE_LABELS[k]}
              </option>
            ))}
          </select>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="input-cic"
            aria-label="Lọc theo đối tượng"
            data-testid="audit-entity-filter"
          >
            <option value="all">Mọi đối tượng</option>
            {entityTypes.map((et) => (
              <option key={et} value={et}>
                {AUDIT_ENTITY_LABELS[et] ?? et}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Từ ngày"
              className="input-cic px-2 text-xs tabular-nums"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Đến ngày"
              className="input-cic px-2 text-xs tabular-nums"
            />
          </div>
        </div>

        {/* Desktop Grid */}
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th w-40 text-left text-slate-500">
                  Thời gian (VN)
                </th>
                <th className="cic-grid-th text-left text-slate-500">
                  Người thực hiện &amp; Phân hệ
                </th>
                <th className="cic-grid-th text-left text-slate-500">
                  Hành động &amp; Đối tượng
                </th>
                <th className="cic-grid-th w-32 text-left text-slate-500">
                  Địa chỉ IP
                </th>
                <th className="cic-grid-th w-20 text-right text-slate-500">
                  Diff
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="cic-grid-cell py-10 text-center text-xs text-slate-400"
                  >
                    Không tìm thấy bản ghi nhật ký phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((row) => (
                  <tr key={row.id}>
                    <td className="cic-grid-cell text-xs text-slate-600 tabular-nums">
                      {formatDateTimeVn(row.createdAt)}
                    </td>
                    <td className="cic-grid-cell">
                      <div className="cic-grid-strong text-slate-900">
                        {row.actorName ?? row.actorId ?? "Hệ thống"}
                      </div>
                      <span
                        className={`mt-0.5 inline-flex rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${ACTOR_BADGE_CLASS[row.actorType]}`}
                      >
                        {AUDIT_ACTOR_TYPE_LABELS[row.actorType]}
                      </span>
                    </td>
                    <td className="cic-grid-cell">
                      <div className="cic-grid-strong text-slate-900">
                        {row.action}
                      </div>
                      <div className="cic-grid-sub text-slate-400">
                        {AUDIT_ENTITY_LABELS[row.entityType] ?? row.entityType}
                        {row.entityId ? ` · ${row.entityId}` : ""}
                      </div>
                    </td>
                    <td className="cic-grid-cell text-xs text-slate-500 tabular-nums">
                      {row.ipAddress ?? "—"}
                    </td>
                    <td className="cic-grid-cell text-right">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(row)}
                        aria-label="Xem JSON diff"
                        title="Xem chi tiết thay đổi"
                        data-testid={`view-audit-log-${row.id}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {pagination.pageItems.map((row) => (
            <div
              key={row.id}
              className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-slate-900">
                    {row.action}
                  </div>
                  <div className="text-xs text-slate-500">
                    {row.actorName ?? "Hệ thống"} ·{" "}
                    {AUDIT_ENTITY_LABELS[row.entityType] ?? row.entityType}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${ACTOR_BADGE_CLASS[row.actorType]}`}
                >
                  {AUDIT_ACTOR_TYPE_LABELS[row.actorType]}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-[11.5px] text-slate-400 tabular-nums">
                <span>{formatDateTimeVn(row.createdAt)}</span>
                <button
                  type="button"
                  onClick={() => setDetailTarget(row)}
                  className="btn-secondary-cic h-7 px-2.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Xem Diff</span>
                </button>
              </div>
            </div>
          ))}
        </div>
        <CicPagination
          {...pagination.controlsProps}
          itemLabel="nhật ký"
          className="rounded-xl border border-slate-200/80"
        />
      </div>

      <AuditLogDetailDrawer
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        target={detailTarget}
      />
    </div>
  );
}

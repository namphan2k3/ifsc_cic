"use client";

import * as React from "react";
import {
  AlertTriangle,
  Eye,
  Lock,
  RotateCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CicPagination } from "@/components/ui/cic-pagination";
import { usePagination } from "@/hooks/use-pagination";
import {
  EMAIL_LOG_STATUS_LABELS,
  EMAIL_TRIGGER_TYPE_LABELS,
  type EmailLogListItem,
  type EmailLogStatus,
  type EmailTriggerType,
} from "@/features/email-logs/schema";
import { EmailLogDetailDrawer } from "./email-log-detail-drawer";

interface AdminEmailLogsClientProps {
  initialLogs: EmailLogListItem[];
  initialStatusFilter?: EmailLogStatus | "all";
  testRedirectEmail: string;
}

const STATUS_BADGE_CLASS: Record<EmailLogStatus, string> = {
  sent: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-rose-50 text-rose-700",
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

export function AdminEmailLogsClient({
  initialLogs,
  initialStatusFilter = "all",
  testRedirectEmail,
}: AdminEmailLogsClientProps) {
  const [logs, setLogs] = React.useState<EmailLogListItem[]>(initialLogs);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<EmailLogStatus | "all">(
    initialStatusFilter,
  );
  const [triggerFilter, setTriggerFilter] = React.useState<
    EmailTriggerType | "all"
  >("all");
  const [detailTarget, setDetailTarget] = React.useState<EmailLogListItem | null>(
    null,
  );
  const [resendingId, setResendingId] = React.useState<string | null>(null);
  const [retryAllOpen, setRetryAllOpen] = React.useState(false);
  const [retryingAll, setRetryingAll] = React.useState(false);

  const counts = React.useMemo(() => {
    let sent = 0;
    let failed = 0;
    let pending = 0;
    let retryableFailed = 0;
    for (const item of logs) {
      if (item.log.status === "sent") sent += 1;
      else if (item.log.status === "pending") pending += 1;
      else if (item.log.status === "failed") {
        failed += 1;
        if (item.canResend) retryableFailed += 1;
      }
    }
    return { total: logs.length, sent, failed, pending, retryableFailed };
  }, [logs]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((item) => {
      if (statusFilter !== "all" && item.log.status !== statusFilter) return false;
      if (triggerFilter !== "all" && item.log.triggerType !== triggerFilter) {
        return false;
      }
      if (q) {
        const hit =
          item.log.recipientTo.toLowerCase().includes(q) ||
          item.log.subject.toLowerCase().includes(q) ||
          (item.companyName?.toLowerCase().includes(q) ?? false) ||
          (item.log.errorMessage?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [logs, search, statusFilter, triggerFilter]);

  const pagination = usePagination(filtered, { defaultPageSize: 20 });

  async function handleQuickResend(item: EmailLogListItem) {
    if (!item.canResend || resendingId) return;
    setResendingId(item.log.id);
    try {
      const res = await fetch(`/api/admin/email-logs/${item.log.id}/resend`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: EmailLogListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi lại email.");
        return;
      }
      setLogs((prev) =>
        prev.map((row) => (row.log.id === json.data!.log.id ? json.data! : row)),
      );
      if (json.data.log.status === "sent") {
        toast.success("Đã gửi lại email thành công.");
      } else {
        toast.error(json.data.log.errorMessage ?? "Gửi lại email thất bại.");
      }
    } catch {
      toast.error("Lỗi kết nối khi gửi lại email.");
    } finally {
      setResendingId(null);
    }
  }

  async function handleConfirmRetryAll() {
    if (retryingAll) return;
    setRetryingAll(true);
    try {
      const res = await fetch("/api/admin/email-logs/retry-all-failed", {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: { attempted: number; succeeded: number; failed: number };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi lại hàng loạt email lỗi.");
        return;
      }
      const listRes = await fetch("/api/admin/email-logs", { cache: "no-store" });
      const listJson = (await listRes.json()) as { data?: EmailLogListItem[] };
      if (listJson.data) setLogs(listJson.data);
      toast.success(
        `Đã gửi lại ${json.data.succeeded}/${json.data.attempted} email lỗi thành công.`,
      );
      setRetryAllOpen(false);
    } catch {
      toast.error("Lỗi kết nối khi gửi lại email lỗi.");
    } finally {
      setRetryingAll(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Go-Live Warning Banner when testRedirectEmail is active (`BR-5.3.5`) */}
      {testRedirectEmail ? (
        <div
          role="alert"
          data-testid="test-redirect-warning-banner"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            strokeWidth={1.75}
          />
          <span>
            <strong>Chế độ Chuyển hướng Email Kiểm thử đang BẬT:</strong> Mọi email khách hàng (bao gồm cả mã OTP Portal) hiện đang được chuyển về{" "}
            <strong>{testRedirectEmail}</strong>. Nhớ xóa trường này trước khi Go-Live chính thức.
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="cic-page-title inline-flex items-center gap-1.5">
          <span>Lịch sử gửi Email</span>
          <InfoTooltip content="Theo dõi toàn bộ thư hệ thống đã gửi (Nhắc hạn, Báo cáo Sale, Bàn giao, Hỗ trợ, OTP). Nội dung email xem trước trong iframe sandbox chống XSS; riêng email OTP/Đặt lại mật khẩu bị khóa nút Gửi lại theo quy chuẩn bảo mật." />
        </h1>

        {counts.retryableFailed > 0 ? (
          <button
            type="button"
            onClick={() => setRetryAllOpen(true)}
            className="btn-primary-cic"
            data-testid="retry-all-failed-btn"
          >
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Gửi lại tất cả lỗi ({counts.retryableFailed})</span>
          </button>
        ) : null}
      </div>

      {/* 4 Compact Clickable Status Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "all"
              ? "border-brand-400 ring-2 ring-brand-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Tổng số thư</div>
          <div className="mt-1 text-[22px] font-bold text-slate-900">{counts.total}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("sent")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "sent"
              ? "border-emerald-400 ring-2 ring-emerald-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Đã gửi thành công</div>
          <div className="mt-1 text-[22px] font-bold text-emerald-600">{counts.sent}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("failed")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "failed"
              ? "border-rose-400 ring-2 ring-rose-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Gửi thất bại</div>
          <div className="mt-1 text-[22px] font-bold text-rose-600">{counts.failed}</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("pending")}
          className={`rounded-xl border bg-white p-3.5 text-left transition-colors ${
            statusFilter === "pending"
              ? "border-amber-400 ring-2 ring-amber-500/15"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-[11.5px] font-medium text-slate-500">Đang chờ gửi</div>
          <div className="mt-1 text-[22px] font-bold text-amber-600">{counts.pending}</div>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="cic-surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo email người nhận, tiêu đề, khách hàng hoặc lỗi..."
              className="input-cic pl-9"
            />
          </div>

          <select
            value={triggerFilter}
            onChange={(e) =>
              setTriggerFilter(e.target.value as EmailTriggerType | "all")
            }
            className="input-cic w-full sm:w-52"
          >
            <option value="all">Mọi loại kích hoạt</option>
            {(Object.keys(EMAIL_TRIGGER_TYPE_LABELS) as EmailTriggerType[]).map((k) => (
              <option key={k} value={k}>
                {EMAIL_TRIGGER_TYPE_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-500">
                  Người nhận &amp; Khách hàng
                </th>
                <th className="cic-grid-th text-left text-slate-500">
                  Tiêu đề &amp; Phân loại
                </th>
                <th className="cic-grid-th w-40 text-left text-slate-500">
                  Trạng thái
                </th>
                <th className="cic-grid-th w-28 text-right text-slate-500">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {pagination.pageItems.map((item) => (
                <tr key={item.log.id}>
                  <td className="cic-grid-cell">
                    <div className="cic-grid-strong text-slate-900">
                      {item.log.recipientTo}
                    </div>
                    <div className="cic-grid-sub text-slate-400">
                      {item.companyName ?? "Email hệ thống / Nội bộ"}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div
                      title={item.log.subject}
                      className="truncate font-medium text-slate-800"
                    >
                      {item.log.subject}
                    </div>
                    <div className="mt-0.5 truncate text-[11.5px] text-slate-400">
                      {EMAIL_TRIGGER_TYPE_LABELS[item.log.triggerType]} ·{" "}
                      <span className="tabular-nums">
                        {formatDateTimeVn(item.log.createdAt)}
                      </span>
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[item.log.status]}`}
                    >
                      {EMAIL_LOG_STATUS_LABELS[item.log.status]}
                    </span>
                    {item.log.errorMessage ? (
                      <div
                        title={item.log.errorMessage}
                        className="mt-0.5 truncate text-[11px] text-rose-600"
                      >
                        {item.log.errorMessage}
                      </div>
                    ) : null}
                  </td>
                  <td className="cic-grid-cell text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(item)}
                        aria-label="Xem nội dung email"
                        title="Xem chi tiết"
                        data-testid={`view-email-log-${item.log.id}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      </button>

                      {item.canResend ? (
                        <button
                          type="button"
                          disabled={resendingId !== null}
                          onClick={() => void handleQuickResend(item)}
                          aria-label="Gửi lại email"
                          title="Gửi lại (Resend)"
                          data-testid={`resend-email-log-${item.log.id}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:opacity-40"
                        >
                          <RotateCw
                            className={`h-4 w-4 ${resendingId === item.log.id ? "animate-spin text-brand-600" : ""}`}
                            strokeWidth={1.75}
                          />
                        </button>
                      ) : item.log.triggerType === "portal_auth" ? (
                        <span
                          title="Khóa Resend cho email OTP / Đặt lại mật khẩu"
                          data-testid={`locked-resend-${item.log.id}`}
                          className="rounded-lg p-1.5 text-slate-300"
                        >
                          <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {pagination.pageItems.map((item) => (
            <div
              key={item.log.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-slate-900">
                    {item.log.recipientTo}
                  </div>
                  <div className="truncate text-xs text-slate-600">
                    {item.log.subject}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[item.log.status]}`}
                >
                  {EMAIL_LOG_STATUS_LABELS[item.log.status]}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatDateTimeVn(item.log.createdAt)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailTarget(item)}
                    className="btn-secondary-cic h-8 px-2.5 text-xs"
                  >
                    Xem thư
                  </button>
                  {item.canResend ? (
                    <button
                      type="button"
                      disabled={resendingId !== null}
                      onClick={() => void handleQuickResend(item)}
                      className="btn-primary-cic h-8 px-2.5 text-xs"
                    >
                      Gửi lại
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
        <CicPagination
          {...pagination.controlsProps}
          itemLabel="email"
          className="rounded-xl border border-slate-200/80"
        />
      </div>

      <EmailLogDetailDrawer
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        target={detailTarget}
        onResent={(updated) => {
          setLogs((prev) =>
            prev.map((row) => (row.log.id === updated.log.id ? updated : row)),
          );
          setDetailTarget(updated);
        }}
      />

      <ConfirmDialog
        open={retryAllOpen}
        onOpenChange={setRetryAllOpen}
        title={`Gửi lại tất cả ${counts.retryableFailed} email thất bại?`}
        description="Hệ thống sẽ thử gửi lại toàn bộ các bản ghi email lỗi hợp lệ (tự động bỏ qua các email OTP / Đặt lại mật khẩu đã khóa bảo mật)."
        confirmLabel="Xác nhận gửi lại"
        loading={retryingAll}
        onConfirm={handleConfirmRetryAll}
      />
    </div>
  );
}

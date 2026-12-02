"use client";

import * as React from "react";
import { BellRing, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  ALERT_RULE_TYPE_LABELS,
  type AlertRuleListItem,
} from "@/features/alert-rules/schema";
import type { EmailTemplate } from "@/features/email-templates/schema";
import type { DigestDryRunResult } from "@/features/email-logs/digest-engine";
import { AlertRuleFormDrawer } from "./alert-rule-form-drawer";
import { AlertDryRunDrawer } from "./alert-dry-run-drawer";

interface AdminAlertRulesClientProps {
  initialRules: AlertRuleListItem[];
  templates: EmailTemplate[];
}

export function AdminAlertRulesClient({
  initialRules,
  templates,
}: AdminAlertRulesClientProps) {
  const [rules, setRules] = React.useState<AlertRuleListItem[]>(initialRules);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<AlertRuleListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<AlertRuleListItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [dryRunOpen, setDryRunOpen] = React.useState(false);
  const [dryRunLoading, setDryRunLoading] = React.useState(false);
  const [dryRunPreview, setDryRunPreview] = React.useState<DigestDryRunResult | null>(
    null,
  );

  async function handleRunDryRun() {
    setDryRunOpen(true);
    setDryRunLoading(true);
    setDryRunPreview(null);
    try {
      const res = await fetch("/api/admin/alert-rules/dry-run", { method: "POST" });
      const json = (await res.json()) as {
        data?: DigestDryRunResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể chạy thử quét hôm nay.");
        setDryRunOpen(false);
        return;
      }
      setDryRunPreview(json.data);
    } catch {
      toast.error("Lỗi kết nối khi chạy thử quét nhắc hạn.");
      setDryRunOpen(false);
    } finally {
      setDryRunLoading(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/alert-rules/${deleteTarget.rule.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        toast.error(json.error ?? "Không thể xóa mốc nhắc hạn.");
        return;
      }
      setRules((prev) => prev.filter((r) => r.rule.id !== deleteTarget.rule.id));
      toast.success("Đã xóa mốc nhắc hạn.");
      setDeleteTarget(null);
    } catch {
      toast.error("Lỗi kết nối khi xóa mốc nhắc hạn.");
    } finally {
      setDeleting(false);
    }
  }

  const activeCount = rules.filter((r) => r.rule.isActive).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="cic-page-title inline-flex items-center gap-1.5">
          <span>Cấu hình Lịch nhắc hạn</span>
          <InfoTooltip content="Thiết lập các mốc gửi Email Digest tự động (số âm = trước hết hạn, 0 = đúng ngày hết hạn, số dương = sau quá hạn hoặc chăm sóc định kỳ Key vĩnh viễn). Hệ thống tự gom nhiều Key cùng khách hàng thành 1 email duy nhất và chống gửi trùng lặp." />
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunDryRun()}
            className="btn-secondary-cic"
            data-testid="alert-rules-dry-run-btn"
          >
            <Play className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
            <span>Chạy thử Quét hôm nay (Dry-Run)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditTarget(null);
              setFormOpen(true);
            }}
            className="btn-primary-cic"
            data-testid="add-alert-rule-btn"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>Thêm mốc nhắc</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="cic-surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
            <span>
              Đang bật <strong className="text-slate-900">{activeCount}</strong>/{rules.length} mốc cảnh báo (lịch Cron chuẩn: 07:30 hàng ngày giờ Việt Nam)
            </span>
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th w-28 text-left text-slate-500">Mốc ngày</th>
                <th className="cic-grid-th text-left text-slate-500">
                  Tên cấu hình &amp; Loại mốc
                </th>
                <th className="cic-grid-th text-left text-slate-500">
                  Mẫu Email &amp; Đối tượng nhận
                </th>
                <th className="cic-grid-th w-28 text-left text-slate-500">Trạng thái</th>
                <th className="cic-grid-th w-24 text-right text-slate-500">Thao tác</th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {rules.map((item) => (
                <tr key={item.rule.id}>
                  <td className="cic-grid-cell">
                    <span className="inline-flex rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 tabular-nums">
                      {item.rule.offsetDays > 0
                        ? `+${item.rule.offsetDays}d`
                        : `${item.rule.offsetDays}d`}
                    </span>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="cic-grid-strong text-slate-900">{item.rule.name}</div>
                    <div className="cic-grid-sub text-slate-500">
                      {ALERT_RULE_TYPE_LABELS[item.rule.ruleType]} · {item.offsetLabel}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="text-xs font-semibold text-slate-800">
                      {item.templateCode}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-slate-500">
                      {[
                        item.rule.notifyCustomer ? "Khách hàng" : null,
                        item.rule.notifySaleOwner ? "Sale phụ trách" : null,
                        item.rule.ccEmails ? `CC: ${item.rule.ccEmails}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        item.rule.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.rule.isActive ? "Đang bật" : "Tạm tắt"}
                    </span>
                  </td>
                  <td className="cic-grid-cell text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(item);
                          setFormOpen(true);
                        }}
                        aria-label="Chỉnh sửa mốc nhắc"
                        title="Chỉnh sửa"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Xóa mốc nhắc"
                        title="Xóa"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {rules.map((item) => (
            <div
              key={item.rule.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold text-brand-700 tabular-nums">
                      {item.rule.offsetDays > 0
                        ? `+${item.rule.offsetDays}d`
                        : `${item.rule.offsetDays}d`}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-slate-900">
                      {item.rule.name}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{item.templateCode}</div>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    item.rule.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.rule.isActive ? "Đang bật" : "Tạm tắt"}
                </span>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget(item);
                    setFormOpen(true);
                  }}
                  className="btn-secondary-cic h-8 px-2.5 text-xs"
                >
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AlertRuleFormDrawer
        open={formOpen}
        onOpenChange={setFormOpen}
        target={editTarget}
        templates={templates}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            setRules((prev) =>
              prev.map((r) => (r.rule.id === saved.rule.id ? saved : r)),
            );
          } else {
            setRules((prev) => [...prev, saved]);
          }
        }}
      />

      <AlertDryRunDrawer
        open={dryRunOpen}
        onOpenChange={setDryRunOpen}
        preview={dryRunPreview}
        loading={dryRunLoading}
        onExecuted={() => undefined}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        variant="danger"
        title="Xóa mốc nhắc hạn này?"
        description={
          deleteTarget
            ? `Mốc "${deleteTarget.rule.name}" sẽ bị xóa khỏi lịch quét tự động. Lịch sử email đã gửi trước đó vẫn được giữ nguyên.`
            : ""
        }
        confirmLabel="Xác nhận xóa"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

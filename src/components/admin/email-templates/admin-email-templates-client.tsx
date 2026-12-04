"use client";

import * as React from "react";
import { Mail, Pencil, Search } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  EMAIL_TEMPLATE_TYPE_LABELS,
  type EmailTemplate,
  type EmailTemplateType,
} from "@/features/email-templates/schema";
import { EmailTemplateEditorDrawer } from "./email-template-editor-drawer";

interface AdminEmailTemplatesClientProps {
  initialTemplates: EmailTemplate[];
  defaultTestEmail: string;
}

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

export function AdminEmailTemplatesClient({
  initialTemplates,
  defaultTestEmail,
}: AdminEmailTemplatesClientProps) {
  const [templates, setTemplates] = React.useState<EmailTemplate[]>(initialTemplates);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<EmailTemplateType | "all">("all");
  const [editTarget, setEditTarget] = React.useState<EmailTemplate | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((item) => {
      if (typeFilter !== "all" && item.templateType !== typeFilter) return false;
      if (q) {
        const hit =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.subjectTemplate.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [templates, search, typeFilter]);

  const activeCount = templates.filter((t) => t.isActive).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="cic-page-title inline-flex items-center gap-1.5">
          <span>Mẫu Email thông báo</span>
          <InfoTooltip content="Quản lý 8 mẫu email chuẩn hệ thống (Nhắc hạn, Báo cáo Sale, Chăm sóc định kỳ, Cổng Khách hàng, Bàn giao NĐ 30, Hỗ trợ). Các mẫu hệ thống không thể xóa cứng nhưng có thể sửa nội dung, xem trước an toàn và gửi thử." />
        </h1>
        <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
          <Mail className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
          <span>
            Đang kích hoạt: <strong className="text-slate-900">{activeCount}</strong>/{templates.length} mẫu
          </span>
        </div>
      </div>

      {/* Filter Bar */}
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
              placeholder="Tìm theo mã mẫu, tên mẫu hoặc tiêu đề..."
              className="input-cic pl-9"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as EmailTemplateType | "all")
            }
            className="input-cic w-full sm:w-52"
          >
            <option value="all">Mọi nhóm mẫu</option>
            {(Object.keys(EMAIL_TEMPLATE_TYPE_LABELS) as EmailTemplateType[]).map(
              (key) => (
                <option key={key} value={key}>
                  {EMAIL_TEMPLATE_TYPE_LABELS[key]}
                </option>
              ),
            )}
          </select>
        </div>

        {/* Desktop Grid */}
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200/80 md:block">
          <table className="cic-grid-table">
            <thead className="cic-grid-head">
              <tr>
                <th className="cic-grid-th text-left text-slate-500">
                  Mã &amp; Tên mẫu
                </th>
                <th className="cic-grid-th text-left text-slate-500">
                  Phân loại &amp; Tiêu đề mẫu
                </th>
                <th className="cic-grid-th w-36 text-left text-slate-500">
                  Trạng thái
                </th>
                <th className="cic-grid-th w-28 text-right text-slate-500">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="cic-grid-body">
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="cic-grid-cell">
                    <div className="flex items-center gap-1.5">
                      <span className="cic-grid-code font-semibold text-slate-900">
                        {item.code}
                      </span>
                      {item.isSystemTemplate ? (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                          Hệ thống
                        </span>
                      ) : null}
                    </div>
                    <div className="cic-grid-sub text-slate-500">{item.name}</div>
                  </td>
                  <td className="cic-grid-cell">
                    <div className="text-xs font-medium text-slate-700">
                      {EMAIL_TEMPLATE_TYPE_LABELS[item.templateType]}
                    </div>
                    <div
                      title={item.subjectTemplate}
                      className="truncate text-[12px] text-slate-400"
                    >
                      {item.subjectTemplate}
                    </div>
                  </td>
                  <td className="cic-grid-cell">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        item.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.isActive ? "Đang bật" : "Đang tắt"}
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {formatDateTimeVn(item.updatedAt)}
                    </div>
                  </td>
                  <td className="cic-grid-cell text-right">
                    <button
                      type="button"
                      onClick={() => setEditTarget(item)}
                      data-testid={`edit-template-${item.code}`}
                      className="btn-secondary-cic h-8 px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Soạn</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900">
                    {item.code}
                  </div>
                  <div className="text-xs text-slate-600">{item.name}</div>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    item.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.isActive ? "Đang bật" : "Đang tắt"}
                </span>
              </div>
              <div className="truncate text-[11.5px] text-slate-400">
                {item.subjectTemplate}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setEditTarget(item)}
                  className="btn-secondary-cic h-8 px-3 text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Soạn &amp; Xem trước</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <EmailTemplateEditorDrawer
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        target={editTarget}
        defaultTestEmail={defaultTestEmail}
        onUpdated={(updated) =>
          setTemplates((prev) =>
            prev.map((t) => (t.id === updated.id ? updated : t)),
          )
        }
      />
    </div>
  );
}

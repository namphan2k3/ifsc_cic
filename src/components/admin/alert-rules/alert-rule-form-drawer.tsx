"use client";

import * as React from "react";
import { Loader2, Save, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  ALERT_RULE_TYPE_LABELS,
  type AlertRuleListItem,
  type AlertRuleType,
} from "@/features/alert-rules/schema";
import type { EmailTemplate } from "@/features/email-templates/schema";

interface AlertRuleFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: AlertRuleListItem | null;
  templates: EmailTemplate[];
  onSaved: (saved: AlertRuleListItem, isEdit: boolean) => void;
}

export function AlertRuleFormDrawer({
  open,
  onOpenChange,
  target,
  templates,
  onSaved,
}: AlertRuleFormDrawerProps) {
  const isEdit = target !== null;
  const [name, setName] = React.useState("");
  const [ruleType, setRuleType] = React.useState<AlertRuleType>("before_or_after_expiry");
  const [offsetDays, setOffsetDays] = React.useState("-15");
  const [templateId, setTemplateId] = React.useState("");
  const [notifyCustomer, setNotifyCustomer] = React.useState(true);
  const [notifySaleOwner, setNotifySaleOwner] = React.useState(true);
  const [ccEmails, setCcEmails] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (target) {
      setName(target.rule.name);
      setRuleType(target.rule.ruleType);
      setOffsetDays(String(target.rule.offsetDays));
      setTemplateId(target.rule.templateId);
      setNotifyCustomer(target.rule.notifyCustomer);
      setNotifySaleOwner(target.rule.notifySaleOwner);
      setCcEmails(target.rule.ccEmails ?? "");
      setIsActive(target.rule.isActive);
    } else {
      setName("");
      setRuleType("before_or_after_expiry");
      setOffsetDays("-15");
      setTemplateId(templates[0]?.id ?? "");
      setNotifyCustomer(true);
      setNotifySaleOwner(true);
      setCcEmails("");
      setIsActive(true);
    }
  }, [open, target, templates]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);

    const parsedOffset = Number(offsetDays);
    if (!Number.isInteger(parsedOffset)) {
      setErrorMsg("Số ngày lệch phải là số nguyên (VD: -30, 0, 30, 365).");
      return;
    }

    setSaving(true);
    try {
      const endpoint = isEdit
        ? `/api/admin/alert-rules/${target.rule.id}`
        : "/api/admin/alert-rules";
      const res = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ruleType,
          offsetDays: parsedOffset,
          templateId,
          notifyCustomer,
          notifySaleOwner,
          ccEmails: ccEmails.trim() || null,
          isActive,
        }),
      });
      const json = (await res.json()) as { data?: AlertRuleListItem; error?: string };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "Không thể lưu cấu hình lịch nhắc hạn.");
        return;
      }
      onSaved(json.data, isEdit);
      toast.success(
        isEdit ? "Đã cập nhật cấu hình lịch nhắc." : "Đã thêm mốc nhắc hạn mới.",
      );
      onOpenChange(false);
    } catch {
      setErrorMsg("Lỗi kết nối khi lưu cấu hình lịch nhắc.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? "Chỉnh sửa mốc nhắc hạn" : "Thêm mốc nhắc hạn mới"}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
            disabled={saving}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="alert-rule-form"
            disabled={saving}
            className="btn-primary-cic"
            data-testid="save-alert-rule-btn"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{isEdit ? "Lưu thay đổi" : "Tạo mốc nhắc"}</span>
          </button>
        </div>
      }
    >
      <form id="alert-rule-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="rule-name" className="label-cic">
            Tên mốc cảnh báo
          </label>
          <input
            id="rule-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Nhắc gia hạn trước 15 ngày"
            className="input-cic"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="rule-type" className="label-cic">
              Loại mốc
            </label>
            <select
              id="rule-type"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as AlertRuleType)}
              className="input-cic"
            >
              {(Object.keys(ALERT_RULE_TYPE_LABELS) as AlertRuleType[]).map((k) => (
                <option key={k} value={k}>
                  {ALERT_RULE_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rule-offset"
              className="label-cic inline-flex items-center gap-1"
            >
              <span>Số ngày lệch</span>
              <InfoTooltip content="Quy ước dấu chuẩn: Số âm (-30, -15) = Trước ngày hết hạn; Số 0 = Đúng ngày hết hạn; Số dương (+30, +60) = Sau khi quá hạn; Mốc chăm sóc Key vĩnh viễn dùng số dương (+365, +730)." />
            </label>
            <input
              id="rule-offset"
              type="number"
              required
              value={offsetDays}
              onChange={(e) => setOffsetDays(e.target.value)}
              className="input-cic tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rule-template" className="label-cic">
            Mẫu Email sử dụng
          </label>
          <select
            id="rule-template"
            required
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            className="input-cic"
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.code} — {tpl.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Đối tượng nhận Email Digest
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={notifyCustomer}
              onChange={(e) => setNotifyCustomer(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Gửi Email gom cho Khách hàng (ưu tiên tài khoản Portal → Email đơn vị)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={notifySaleOwner}
              onChange={(e) => setNotifySaleOwner(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Gửi báo cáo tổng hợp cho Sale phụ trách</span>
          </label>
        </div>

        <div>
          <label
            htmlFor="rule-cc"
            className="label-cic inline-flex items-center gap-1"
          >
            <span>Email CC bổ sung (tùy chọn)</span>
            <InfoTooltip content="Nhập nhiều email ngăn cách nhau bằng dấu phẩy (,), ví dụ: cskh@cic.com.vn, manager@cic.com.vn." />
          </label>
          <input
            id="rule-cc"
            type="text"
            value={ccEmails}
            onChange={(e) => setCcEmails(e.target.value)}
            placeholder="cskh@cic.com.vn, sales-lead@cic.com.vn"
            className="input-cic"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span>Đang kích hoạt quét tự động</span>
        </label>
      </form>
    </SlideOverPanel>
  );
}

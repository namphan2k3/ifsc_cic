"use client";

import * as React from "react";
import { CheckCircle2, FileCheck2, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { PortalAccountListItem } from "@/features/customer-contacts/schema";

interface QuickHandoverOutputBlockProps {
  customerContacts: PortalAccountListItem[];
  enablePortal: boolean;
  onEnablePortalChange: (val: boolean) => void;
  portalContactEmail: string;
  onPortalContactEmailChange: (val: string) => void;
  portalContactName: string;
  onPortalContactNameChange: (val: string) => void;
  portalContactPhone: string;
  onPortalContactPhoneChange: (val: string) => void;

  issueHandoverDoc: boolean;
  onIssueHandoverDocChange: (val: boolean) => void;
  keyDisplayMode: "masked" | "full";
  onKeyDisplayModeChange: (val: "masked" | "full") => void;
  customerRepresentativeName: string;
  onCustomerRepresentativeNameChange: (val: string) => void;

  sendNotificationEmail: boolean;
  onSendNotificationEmailChange: (val: boolean) => void;
}

export function QuickHandoverOutputBlock({
  customerContacts,
  enablePortal,
  onEnablePortalChange,
  portalContactEmail,
  onPortalContactEmailChange,
  portalContactName,
  onPortalContactNameChange,
  portalContactPhone,
  onPortalContactPhoneChange,
  issueHandoverDoc,
  onIssueHandoverDocChange,
  keyDisplayMode,
  onKeyDisplayModeChange,
  customerRepresentativeName,
  onCustomerRepresentativeNameChange,
  sendNotificationEmail,
  onSendNotificationEmailChange,
}: QuickHandoverOutputBlockProps) {
  const matchedExistingContact = React.useMemo(() => {
    const email = portalContactEmail.trim().toLowerCase();
    if (!email) return null;
    return (
      customerContacts.find(
        (c) => c.contact.email.toLowerCase() === email,
      ) ?? null
    );
  }, [customerContacts, portalContactEmail]);

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-600">
            3
          </span>
          <span>Cổng Khách hàng &amp; Biên bản NĐ 30</span>
        </h3>
        <InfoTooltip content="Tự động gắn tài khoản Cổng Khách hàng (giữ nguyên mật khẩu nếu đã có), phát hành Biên bản bàn giao chuẩn Nghị định 30 và xếp hàng gửi email thông báo." />
      </div>

      {/* Portal toggle & contact picker */}
      <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={enablePortal}
            onChange={(e) => onEnablePortalChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <KeyRound className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Bật / Gắn tài khoản Cổng Khách hàng</span>
          </span>
        </label>

        {enablePortal ? (
          <div className="space-y-3 pl-6">
            {customerContacts.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400">
                  Đầu mối có sẵn:
                </span>
                {customerContacts.map((item) => {
                  const active =
                    item.contact.email.toLowerCase() ===
                    portalContactEmail.trim().toLowerCase();
                  return (
                    <button
                      key={item.contact.id}
                      type="button"
                      onClick={() => {
                        onPortalContactEmailChange(item.contact.email);
                        onPortalContactNameChange(item.contact.fullName);
                        onPortalContactPhoneChange(item.contact.phone ?? "");
                      }}
                      className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors ${
                        active
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {item.contact.fullName} ({item.contact.email})
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Email đầu mối IT nhận bản quyền *
                </label>
                <input
                  type="email"
                  value={portalContactEmail}
                  onChange={(e) => onPortalContactEmailChange(e.target.value)}
                  placeholder="it.admin@donvi.vn"
                  className="input-cic bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={portalContactPhone}
                  onChange={(e) => onPortalContactPhoneChange(e.target.value)}
                  placeholder="0903..."
                  className="input-cic bg-white tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Họ tên đầu mối tiếp nhận
                </label>
                <input
                  type="text"
                  value={portalContactName}
                  onChange={(e) => onPortalContactNameChange(e.target.value)}
                  placeholder="VD: Phạm Hoàng Nam"
                  className="input-cic bg-white"
                />
              </div>
            </div>

            {matchedExistingContact ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
                <span>
                  Email đã có tài khoản Cổng Khách hàng — hệ thống giữ nguyên mật khẩu hiện tại của khách.
                </span>
              </div>
            ) : portalContactEmail.trim() ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-600">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" strokeWidth={1.75} />
                <span>
                  Tài khoản Portal mới sẽ được khởi tạo kèm liên kết kích hoạt (hiệu lực 24 giờ).
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Decree 30 Handover Minute toggle */}
      <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={issueHandoverDoc}
            onChange={(e) => onIssueHandoverDocChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <FileCheck2 className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Phát hành ngay Biên bản bàn giao chuẩn Nghị định 30 (BBBG-CIC)</span>
          </span>
        </label>

        {issueHandoverDoc ? (
          <div className="space-y-3 pl-6">
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Chế độ hiển thị Mã Key trên Biên bản
              </span>
              <div className="inline-flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onKeyDisplayModeChange("masked")}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    keyDisplayMode === "masked"
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Che giữa mã Key
                </button>
                <button
                  type="button"
                  onClick={() => onKeyDisplayModeChange("full")}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    keyDisplayMode === "full"
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  In đủ mã Key
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Đại diện ký phía Khách hàng (tùy chọn)
              </label>
              <input
                type="text"
                value={customerRepresentativeName}
                onChange={(e) => onCustomerRepresentativeNameChange(e.target.value)}
                placeholder="Tự điền theo hồ sơ khách hàng nếu để trống"
                className="input-cic bg-white"
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Email notification toggle */}
      <label className="flex cursor-pointer items-center gap-2.5 px-1">
        <input
          type="checkbox"
          checked={sendNotificationEmail}
          onChange={(e) => onSendNotificationEmailChange(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
        />
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-slate-700">
          <Mail className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
          <span>Gửi email thông báo bàn giao bản quyền tới đầu mối IT</span>
        </span>
      </label>
    </section>
  );
}

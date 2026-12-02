"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, KeyRound, Loader2, Save, ShieldCheck, UserCircle2 } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { portalHref } from "@/lib/portal-href";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import type { PortalProfileViewData } from "@/features/portal-workspace/schema";

interface PortalProfileClientProps {
  initialData: PortalProfileViewData;
  useShortPortalPaths: boolean;
}

export function PortalProfileClient({
  initialData,
  useShortPortalPaths,
}: PortalProfileClientProps) {
  const { customer, linkedCompanyCount } = initialData;
  const [fullName, setFullName] = React.useState(initialData.contact.fullName);
  const [position, setPosition] = React.useState(initialData.contact.position ?? "");
  const [phone, setPhone] = React.useState(initialData.contact.phone ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [hasPasswordSet, setHasPasswordSet] = React.useState(initialData.hasPasswordSet);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPwd, setSavingPwd] = React.useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await portalMutationFetch("/api/portal/profile", customer.id, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: fullName.trim(),
          position: position.trim() || null,
          phone: phone.trim() || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể cập nhật thông tin đầu mối.");
        }
        return;
      }
      toast.success("Đã cập nhật thông tin cá nhân thành công.");
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu hồ sơ.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await portalMutationFetch(
        "/api/portal/profile/change-password",
        customer.id,
        {
          method: "POST",
          body: JSON.stringify({
            currentPassword: hasPasswordSet ? currentPassword : null,
            newPassword,
            confirmPassword,
          }),
        },
      );
      const json = (await res.json()) as {
        data?: { syncedCompanies: number };
        error?: string;
      };
      if (!res.ok) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể cập nhật mật khẩu.");
        }
        return;
      }
      setHasPasswordSet(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const count = json.data?.syncedCompanies ?? 1;
      toast.success(
        count > 1
          ? `Đã cập nhật mật khẩu và tự động đồng bộ trên cả ${count} đơn vị gắn với email này.`
          : "Đã cập nhật mật khẩu đăng nhập thành công.",
      );
    } catch {
      toast.error("Lỗi kết nối máy chủ khi đổi mật khẩu.");
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Hồ sơ Tài khoản &amp; Đơn vị</span>
          <InfoTooltip content="Xem thông tin pháp nhân dùng trên Biên bản bàn giao NĐ 30, cập nhật đầu mối CNTT và đổi mật khẩu đăng nhập." />
        </h1>
      </div>

      {/* Block 1: Legal Entity (Read-only) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-[14px] font-bold text-slate-900">
            <Building2 className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
            <span>Thông tin pháp nhân đơn vị (Chỉ đọc)</span>
          </h2>
          <Link
            href={portalHref("/portal/support", useShortPortalPaths)}
            className="text-[12px] font-semibold text-brand-600 hover:underline"
          >
            Yêu cầu CIC cập nhật thông tin pháp nhân →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tên pháp nhân đầy đủ
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              {customer.companyName}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Mã số thuế / Mã ĐVQHNS
            </div>
            <div className="mt-1 font-semibold text-slate-900 tabular-nums">
              {customer.taxCode}
            </div>
          </div>
          <div className="sm:col-span-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Địa chỉ trụ sở
            </div>
            <div className="mt-1 text-slate-700">{customer.address ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Đại diện ký Biên bản
            </div>
            <div className="mt-1 text-slate-700">
              {[customer.representativeName, customer.representativeTitle]
                .filter(Boolean)
                .join(" · ") || "—"}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Block 2: Contact Info */}
        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-[14px] font-bold text-slate-900">
                <UserCircle2 className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
                <span>Thông tin đầu mối CNTT</span>
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Email đăng nhập (Chỉ đọc)
              </label>
              <input
                type="email"
                value={initialData.contact.email}
                disabled
                className="input-cic cursor-not-allowed bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Họ và tên *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-cic"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Chức vụ / Bộ phận
                </label>
                <input
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="VD: Trưởng phòng CNTT"
                  className="input-cic"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0903..."
                  className="input-cic tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingProfile}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>Lưu thông tin</span>
            </button>
          </div>
        </form>

        {/* Block 3: Change / Set Password */}
        <form
          onSubmit={handleChangePassword}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-[14px] font-bold text-slate-900">
                <KeyRound className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
                <span>
                  {hasPasswordSet
                    ? "Đổi mật khẩu đăng nhập"
                    : "Thiết lập mật khẩu đăng nhập"}
                </span>
              </h2>
            </div>

            {linkedCompanyCount > 1 ? (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-800">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
                <span>
                  Email này đang quản trị {linkedCompanyCount} đơn vị. Mật khẩu mới sẽ tự động đồng bộ thống nhất cho tất cả các đơn vị.
                </span>
              </div>
            ) : null}

            {hasPasswordSet ? (
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Mật khẩu hiện tại *
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="input-cic"
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Mật khẩu mới (tối thiểu 8 ký tự) *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="input-cic"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Nhập lại mật khẩu mới *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="input-cic"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingPwd}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {savingPwd ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>{hasPasswordSet ? "Cập nhật mật khẩu" : "Lưu mật khẩu mới"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import Image from "next/image";
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { PublicCheckinContext } from "@/features/self-checkin/schema";

interface SelfCheckinClientProps {
  token: string;
  context: PublicCheckinContext | null;
}

const WIN_CMD = "hostname & getmac";

function formatDateVn(iso: string | null): string {
  if (!iso) return "Vĩnh viễn";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function calcDaysLeft(iso: string): number {
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

export function SelfCheckinClient({ token, context }: SelfCheckinClientProps) {
  const [endUserName, setEndUserName] = React.useState("");
  const [pcName, setPcName] = React.useState("");
  const [macAddress, setMacAddress] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [endUserEmail, setEndUserEmail] = React.useState("");
  const [endUserPhone, setEndUserPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [completed, setCompleted] = React.useState<{
    pcName: string;
    endUserName: string;
  } | null>(null);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}.`);
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/public/checkin/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endUserName: endUserName.trim(),
            pcName: pcName.trim(),
            macAddress: macAddress.trim() || null,
            department: department.trim() || null,
            endUserEmail: endUserEmail.trim() || null,
            endUserPhone: endUserPhone.trim() || null,
          }),
        },
      );
      const json = (await res.json()) as {
        data?: { pcName: string; endUserName: string };
        error?: string;
      };
      if (!res.ok || !json.data) {
        const msg =
          json.error ?? "Không thể gửi thông tin khai báo máy tính lúc này.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      setCompleted(json.data);
      toast.success("Đã ghi nhận thông tin máy trạm thành công.");
    } catch {
      const msg = "Lỗi kết nối máy chủ. Vui lòng thử lại.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  // `BR-4.3.2` ZERO LEAK screen for invalid / expired / burned / revoked tokens
  if (!context) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
        <div className="w-full max-w-[440px] rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <ShieldAlert className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h1 className="mt-4 text-[17px] font-bold text-slate-900">
            Liên kết không còn hiệu lực
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
            Liên kết giao bản quyền này đã hoàn tất khai báo hoặc hết thời hạn hiệu lực. Vui lòng liên hệ bộ phận CNTT của đơn vị.
          </p>
        </div>
      </div>
    );
  }

  // `Section 7 #3`: Client holds clean post-submit confirmation in active tab
  if (completed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
        <div className="w-full max-w-[440px] rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h1 className="mt-4 text-[17px] font-bold text-slate-900">
            Hoàn tất khai báo máy trạm
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
            Đã ghi nhận bản quyền <strong>{context.productName}</strong> cho{" "}
            <strong>{completed.endUserName}</strong> trên máy{" "}
            <strong>{completed.pcName}</strong>.
          </p>
          <p className="mt-3 text-[12px] text-slate-400">
            Liên kết tự khai báo này đã tự động hủy hiệu lực để bảo mật. Nếu cần điều chỉnh thông tin, vui lòng liên hệ bộ phận CNTT của đơn vị.
          </p>
        </div>
      </div>
    );
  }

  const daysLeft = calcDaysLeft(context.checkinExpiresAt);

  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-3 py-5 sm:px-4 sm:py-8">
      <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image
              src="/images/cic-logo.png"
              alt="CIC"
              width={90}
              height={54}
              priority
              className="h-6 w-auto shrink-0 object-contain"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-[12.5px] font-bold text-slate-900">
                Khai báo máy cài đặt
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {context.companyName}
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
            Còn hạn {daysLeft} ngày
          </span>
        </div>

        <div className="space-y-3.5 p-4">
          {/* Software & Key Card */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Phần mềm được cấp
              </div>
              <div className="mt-0.5 text-[14px] font-bold text-slate-900">
                {context.productName}
              </div>
              <div className="text-[12px] text-slate-500 tabular-nums">
                {context.version ? `Phiên bản ${context.version} · ` : ""}
                Hạn dùng: {formatDateVn(context.expiredAt)}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <span className="break-all text-[13px] font-bold text-slate-900 tabular-nums">
                {context.keyCode}
              </span>
              <button
                type="button"
                onClick={() => void copyText(context.keyCode, "mã bản quyền")}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11.5px] font-semibold text-brand-700 hover:bg-brand-100"
              >
                <Copy className="h-3 w-3" strokeWidth={1.75} />
                <span>Sao chép</span>
              </button>
            </div>

            {context.installerUrl || context.guideUrl ? (
              <div className="grid grid-cols-2 gap-2">
                {context.installerUrl ? (
                  <a
                    href={context.installerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary-cic inline-flex h-8 items-center justify-center gap-1.5 text-[12px]"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Tải bộ cài gốc</span>
                  </a>
                ) : null}
                {context.guideUrl ? (
                  <a
                    href={context.guideUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary-cic inline-flex h-8 items-center justify-center gap-1.5 text-[12px]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                    <span>Hướng dẫn</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* 1-click Windows hostname & getmac command */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Terminal className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                <span>Lấy nhanh Tên máy &amp; MAC trên Windows</span>
                <InfoTooltip content="Nhấn Windows + R, gõ cmd rồi Enter. Dán lệnh này vào cửa sổ đen để hiện ngay Tên máy tính và Địa chỉ MAC." />
              </div>
              <div className="mt-0.5 text-[12.5px] font-bold text-slate-900 tabular-nums">
                {WIN_CMD}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyText(WIN_CMD, "lệnh kiểm tra máy")}
              className="btn-secondary-cic h-7 shrink-0 px-2.5 text-[11.5px]"
            >
              Sao chép lệnh
            </button>
          </div>

          {errorMsg ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
              {errorMsg}
            </div>
          ) : null}

          {/* Clean blank declaration form (ZERO old employee pre-fill!) */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Họ và tên người sử dụng *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={endUserName}
                onChange={(e) => setEndUserName(e.target.value)}
                placeholder="VD: Vũ Đình Khoa"
                className="input-cic"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên máy tính (PC Name) *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={pcName}
                onChange={(e) => setPcName(e.target.value)}
                placeholder="VD: PC-DUAN-07"
                className="input-cic"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Địa chỉ MAC / HostID
                </label>
                <input
                  type="text"
                  value={macAddress}
                  onChange={(e) => setMacAddress(e.target.value)}
                  placeholder="AA-BB-CC-DD-EE-FF"
                  className="input-cic tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Phòng / Ban
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="VD: Phòng Kỹ thuật"
                  className="input-cic"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Email công việc
                </label>
                <input
                  type="email"
                  value={endUserEmail}
                  onChange={(e) => setEndUserEmail(e.target.value)}
                  placeholder="khoa.vd@donvi.vn"
                  className="input-cic"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={endUserPhone}
                  onChange={(e) => setEndUserPhone(e.target.value)}
                  placeholder="0903..."
                  className="input-cic tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary-cic inline-flex h-10 w-full items-center justify-center gap-2 text-[13px]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>Xác nhận khai báo máy trạm</span>
            </button>

            <p className="text-center text-[11.5px] text-slate-400">
              Liên kết sử dụng 01 lần duy nhất và tự động hết hiệu lực sau khi gửi.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Laptop, ShieldCheck } from "lucide-react";
import {
  CicAuthSplitShell,
  type AuthHighlightItem,
} from "@/components/ui/cic-auth-split-shell";
import { FilledInput } from "@/components/ui/filled-input";
import { toast } from "@/components/ui/toast-provider";

const RECOVERY_HIGHLIGHTS: AuthHighlightItem[] = [
  {
    icon: ShieldCheck,
    title: "Liên kết khôi phục dùng một lần",
    description:
      "Liên kết có hiệu lực trong 24 giờ và tự hủy ngay sau khi bạn đặt mật khẩu mới.",
  },
  {
    icon: Download,
    title: "Đăng nhập nhanh không cần mật khẩu",
    description:
      "Bạn luôn có thể chọn nhận mã xác thực 6 chữ số qua email để vào cổng ngay lập tức.",
  },
  {
    icon: Laptop,
    title: "Bảo vệ dữ liệu bản quyền đơn vị",
    description:
      "Phiên đăng nhập được cô lập riêng cho từng doanh nghiệp và cơ quan sử dụng.",
  },
];

export function ForgotPasswordCard() {
  const [email, setEmail] = React.useState("");
  const [sentMsg, setSentMsg] = React.useState<string | null>(null);
  const [devResetToken, setDevResetToken] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/portal/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as {
        message?: string;
        devResetToken?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Không thể xử lý yêu cầu.");
        return;
      }
      setSentMsg(json.message ?? "Đã gửi hướng dẫn khôi phục mật khẩu.");
      setDevResetToken(json.devResetToken ?? null);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <CicAuthSplitShell
      portalSubLabel="Cổng khách hàng • qlkh.cic.com.vn"
      heroWhiteLine="Khôi phục"
      heroBrandLine="quyền truy cập."
      heroSubtitle="Cơ chế xác thực an toàn dành cho đầu mối CNTT khách hàng."
      highlights={RECOVERY_HIGHLIGHTS}
      heading="Quên mật khẩu"
      subheading="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu mới"
    >
      {sentMsg ? (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-900">
          <p>{sentMsg}</p>
          {devResetToken && (
            <Link
              href={`/portal/reset-password?token=${encodeURIComponent(devResetToken)}`}
              className="inline-block font-semibold text-brand-700 hover:underline"
            >
              Mở liên kết đặt lại mật khẩu →
            </Link>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="block text-[13px] font-medium text-slate-700"
            >
              Email người liên hệ
            </label>
            <FilledInput
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="it.admin@donvi.vn"
              className="h-11 rounded-xl"
              required
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary-cic h-11 w-full rounded-xl text-sm"
          >
            {loading ? "Đang gửi..." : "Gửi liên kết đặt lại mật khẩu"}
          </button>
        </form>
      )}

      <div>
        <Link
          href="/portal/login"
          className="text-xs font-medium text-slate-500 hover:text-brand-600"
        >
          ← Quay lại đăng nhập
        </Link>
      </div>
    </CicAuthSplitShell>
  );
}

export function ResetPasswordCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không trùng khớp.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Không thể đặt lại mật khẩu.");
        return;
      }
      toast.success(json.message ?? "Đã cập nhật mật khẩu mới.");
      router.push("/portal/login");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <CicAuthSplitShell
      portalSubLabel="Cổng khách hàng • qlkh.cic.com.vn"
      heroWhiteLine="Thiết lập"
      heroBrandLine="mật khẩu mới."
      heroSubtitle="Mật khẩu được mã hóa một chiều an toàn trên hệ thống CIC."
      highlights={RECOVERY_HIGHLIGHTS}
      heading="Đặt lại mật khẩu"
      subheading="Nhập mật khẩu mới tối thiểu 8 ký tự cho tài khoản của bạn"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="new-pwd"
            className="block text-[13px] font-medium text-slate-700"
          >
            Mật khẩu mới
          </label>
          <FilledInput
            id="new-pwd"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            className="h-11 rounded-xl"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm-pwd"
            className="block text-[13px] font-medium text-slate-700"
          >
            Xác nhận mật khẩu mới
          </label>
          <FilledInput
            id="confirm-pwd"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            className="h-11 rounded-xl"
            required
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !token}
          className="btn-primary-cic h-11 w-full rounded-xl text-sm"
        >
          {loading ? "Đang lưu mật khẩu..." : "Lưu mật khẩu mới"}
        </button>
      </form>
    </CicAuthSplitShell>
  );
}

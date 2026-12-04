"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, FileCheck2, KeyRound, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import {
  CicAuthSplitShell,
  type AuthHighlightItem,
} from "@/components/ui/cic-auth-split-shell";
import { FilledInput } from "@/components/ui/filled-input";
import { toast } from "@/components/ui/toast-provider";

const ADMIN_HIGHLIGHTS: AuthHighlightItem[] = [
  {
    icon: KeyRound,
    title: "Cấp phát & theo dõi thời hạn",
    description:
      "Quản lý kho mã bản quyền đa hãng, đối chiếu trạng thái kích hoạt và nhắc gia hạn tự động.",
  },
  {
    icon: FileCheck2,
    title: "Biên bản & giấy xác nhận chuẩn nhà nước",
    description:
      "Kết xuất biên bản bàn giao và giấy xác nhận quyền sử dụng chuẩn Nghị định 30/2020/NĐ-CP.",
  },
  {
    icon: ShieldCheck,
    title: "Phân quyền & kiểm toán chặt chẽ",
    description:
      "Kiểm soát truy cập chi tiết theo vai trò nội bộ và lưu vết đầy đủ lịch sử thao tác.",
  },
];

export function AdminLoginForm({ isDevMode }: { isDevMode: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = React.useState(
    isDevMode ? "hung.pq@cic.com.vn" : "",
  );
  const [password, setPassword] = React.useState(isDevMode ? "CicAdmin@2026" : "");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showForgotHelp, setShowForgotHelp] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lockedNotice, setLockedNotice] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("reason") === "locked") {
      setLockedNotice(true);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Đăng nhập thất bại.");
        return;
      }

      toast.success("Đăng nhập thành công.");
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CicAuthSplitShell
      portalSubLabel="Quản trị bản quyền nội bộ"
      heroWhiteLine="Quản trị"
      heroBrandLine="bản quyền tập trung."
      heroSubtitle="Cấp phát nhanh chóng, kiểm soát vòng đời bản quyền chính xác."
      highlights={ADMIN_HIGHLIGHTS}
      heading="Đăng nhập"
      subheading="Sử dụng email công vụ @cic.com.vn để truy cập hệ thống quản trị"
    >
      {lockedNotice ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
          Phiên quản trị trước đã kết thúc do tài khoản vừa bị khóa hoặc thay đổi quyền truy cập. Vui lòng đăng nhập lại.
        </div>
      ) : null}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="admin-id"
            className="block text-[13px] font-medium text-slate-700"
          >
            Email công vụ hoặc tên đăng nhập
          </label>
          <FilledInput
            id="admin-id"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="ten.ho@cic.com.vn"
            className="h-11 rounded-xl"
            required
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-pwd"
              className="block text-[13px] font-medium text-slate-700"
            >
              Mật khẩu
            </label>
            <button
              type="button"
              onClick={() => setShowForgotHelp((prev) => !prev)}
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              Quên mật khẩu?
            </button>
          </div>

          <div className="relative">
            <FilledInput
              id="admin-pwd"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="h-11 rounded-xl pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {showForgotHelp && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Tài khoản quản trị nội bộ do Ban CNTT cấp phát. Vui lòng liên hệ Quản trị viên hoặc gọi{" "}
              <strong className="text-slate-800">{siteConfig.contact.hotline}</strong> để đặt lại mật khẩu.
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary-cic h-11 w-full rounded-xl text-sm"
        >
          {submitting ? "Đang xác thực..." : "Đăng nhập"}
        </button>
      </form>
    </CicAuthSplitShell>
  );
}

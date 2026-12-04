"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Tabs from "@radix-ui/react-tabs";
import { Download, Eye, EyeOff, Laptop, ShieldCheck } from "lucide-react";
import {
  CicAuthSplitShell,
  type AuthHighlightItem,
} from "@/components/ui/cic-auth-split-shell";
import { FilledInput } from "@/components/ui/filled-input";
import { toast } from "@/components/ui/toast-provider";
import type { PortalCompanyOption } from "@/features/customer-contacts/service";

const PORTAL_HIGHLIGHTS: AuthHighlightItem[] = [
  {
    icon: ShieldCheck,
    title: "Tra cứu bản quyền chính hãng",
    description:
      "Xem đầy đủ danh mục mã kích hoạt, hợp đồng và thời hạn bảo hành do CIC cung cấp.",
  },
  {
    icon: Download,
    title: "Tải bộ cài & hướng dẫn kích hoạt",
    description:
      "Truy cập trực tiếp bộ cài đặt theo từng phiên bản và quy trình chuyển đổi thiết bị.",
  },
  {
    icon: Laptop,
    title: "Quản lý thiết bị nội bộ dễ dàng",
    description:
      "Ghi nhận nhanh tên máy, địa chỉ MAC, phòng ban hoặc gửi liên kết cho kỹ sư tự khai báo.",
  },
];

export function PortalLoginCard({ isDevMode }: { isDevMode: boolean }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<"otp" | "password">(
    isDevMode ? "password" : "otp",
  );

  const [otpEmail, setOtpEmail] = React.useState(
    isDevMode ? "it.admin@pctiengiang.vn" : "",
  );
  const [otpSent, setOtpSent] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [otpCompanies, setOtpCompanies] = React.useState<PortalCompanyOption[]>([]);

  const [identifier, setIdentifier] = React.useState(
    isDevMode ? "it.admin@pctiengiang.vn" : "",
  );
  const [password, setPassword] = React.useState(isDevMode ? "CicPortal@2026" : "");
  const [showPassword, setShowPassword] = React.useState(false);
  const [pwdCompanies, setPwdCompanies] = React.useState<PortalCompanyOption[]>([]);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lockedNotice, setLockedNotice] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("reason") === "locked") {
      setLockedNotice(true);
    }
  }, []);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOtpCompanies([]);

    try {
      const res = await fetch("/api/portal/auth/otp-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail }),
      });
      const json = (await res.json()) as {
        devOtpPreview?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Không thể gửi mã xác thực.");
        return;
      }

      setOtpSent(true);
      if (json.devOtpPreview) {
        setOtpCode(json.devOtpPreview);
      }
      toast.success("Mã xác thực 6 chữ số đã được gửi tới email của bạn.");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(selectedCustomerId?: string) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/portal/auth/otp-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: otpEmail,
          otpCode,
          ...(selectedCustomerId ? { customerId: selectedCustomerId } : {}),
        }),
      });
      const json = (await res.json()) as {
        status?: "authenticated" | "select_company";
        companies?: PortalCompanyOption[];
        error?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Xác thực OTP thất bại.");
        return;
      }

      if (json.status === "select_company" && json.companies) {
        setOtpCompanies(json.companies);
        return;
      }

      toast.success("Đăng nhập thành công.");
      router.push("/portal");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordLogin(selectedCustomerId?: string) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/portal/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          ...(selectedCustomerId ? { customerId: selectedCustomerId } : {}),
        }),
      });
      const json = (await res.json()) as {
        status?: "authenticated" | "select_company";
        companies?: PortalCompanyOption[];
        error?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Đăng nhập thất bại.");
        return;
      }

      if (json.status === "select_company" && json.companies) {
        setPwdCompanies(json.companies);
        return;
      }

      toast.success("Đăng nhập thành công.");
      router.push("/portal");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <CicAuthSplitShell
      portalSubLabel="Cổng khách hàng • qlkh.cic.com.vn"
      heroWhiteLine="Quản lý"
      heroBrandLine="tài sản phần mềm."
      heroSubtitle="Tra cứu bản quyền chính hãng, phân bổ thiết bị minh bạch."
      highlights={PORTAL_HIGHLIGHTS}
      heading="Đăng nhập"
      subheading="Sử dụng email đầu mối đã đăng ký với CIC để truy cập bản quyền đơn vị"
    >
      {lockedNotice ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
          Phiên làm việc trước đã kết thúc do tài khoản hoặc đơn vị vừa được cập nhật quyền truy cập. Vui lòng đăng nhập lại.
        </div>
      ) : null}
      <Tabs.Root
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as "otp" | "password");
          setError(null);
        }}
        className="space-y-5"
      >
        <Tabs.List className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <Tabs.Trigger
            value="otp"
            className="rounded-lg py-2.5 text-slate-500 transition data-[state=active]:bg-white data-[state=active]:text-brand-600 data-[state=active]:shadow-sm"
          >
            Mã xác thực Email
          </Tabs.Trigger>
          <Tabs.Trigger
            value="password"
            className="rounded-lg py-2.5 text-slate-500 transition data-[state=active]:bg-white data-[state=active]:text-brand-600 data-[state=active]:shadow-sm"
          >
            Mật khẩu
          </Tabs.Trigger>
        </Tabs.List>

        {/* TAB 1: EMAIL OTP 6 DIGITS */}
        <Tabs.Content value="otp" className="space-y-5 outline-none">
          {otpCompanies.length > 1 ? (
            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-slate-700">
                Chọn đơn vị làm việc trong phiên này
              </div>
              {otpCompanies.map((comp) => (
                <button
                  key={comp.customerId}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleVerifyOtp(comp.customerId)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50"
                >
                  <div>
                    <div className="text-[13px] font-semibold text-slate-900">
                      {comp.companyName}
                    </div>
                    <div className="text-xs text-slate-500">MST: {comp.taxCode}</div>
                  </div>
                  <span className="text-xs font-semibold text-brand-600">Chọn →</span>
                </button>
              ))}
            </div>
          ) : !otpSent ? (
            <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="otp-email"
                  className="block text-[13px] font-medium text-slate-700"
                >
                  Email người liên hệ
                </label>
                <FilledInput
                  id="otp-email"
                  type="email"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="it.admin@donvi.vn"
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary-cic h-11 w-full rounded-xl text-sm"
              >
                {loading ? "Đang gửi mã..." : "Nhận mã xác thực 6 số"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleVerifyOtp();
              }}
              className="space-y-5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="truncate text-slate-500">
                  Đã gửi tới <strong className="text-slate-800">{otpEmail}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpCode("");
                  }}
                  className="shrink-0 font-medium text-brand-600 hover:underline"
                >
                  Đổi email
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="otp-code"
                  className="block text-[13px] font-medium text-slate-700"
                >
                  Mã xác thực 6 chữ số
                </label>
                <FilledInput
                  id="otp-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="h-11 rounded-xl text-center text-lg font-semibold tracking-[0.35em]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="btn-primary-cic h-11 w-full rounded-xl text-sm"
              >
                {loading ? "Đang xác thực..." : "Xác nhận đăng nhập"}
              </button>
            </form>
          )}
        </Tabs.Content>

        {/* TAB 2: PASSWORD */}
        <Tabs.Content value="password" className="space-y-5 outline-none">
          {pwdCompanies.length > 1 ? (
            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-slate-700">
                Chọn đơn vị làm việc
              </div>
              {pwdCompanies.map((comp) => (
                <button
                  key={comp.customerId}
                  type="button"
                  disabled={loading}
                  onClick={() => void handlePasswordLogin(comp.customerId)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50"
                >
                  <div>
                    <div className="text-[13px] font-semibold text-slate-900">
                      {comp.companyName}
                    </div>
                    <div className="text-xs text-slate-500">MST: {comp.taxCode}</div>
                  </div>
                  <span className="text-xs font-semibold text-brand-600">Chọn →</span>
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handlePasswordLogin();
              }}
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="portal-id"
                  className="block text-[13px] font-medium text-slate-700"
                >
                  Email hoặc tên đăng nhập
                </label>
                <FilledInput
                  id="portal-id"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="it.admin@donvi.vn"
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="portal-pwd"
                    className="block text-[13px] font-medium text-slate-700"
                  >
                    Mật khẩu
                  </label>
                  <Link
                    href="/portal/forgot-password"
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <FilledInput
                    id="portal-pwd"
                    type={showPassword ? "text" : "password"}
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
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary-cic h-11 w-full rounded-xl text-sm"
              >
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          )}
        </Tabs.Content>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
            {error}
          </div>
        )}
      </Tabs.Root>
    </CicAuthSplitShell>
  );
}

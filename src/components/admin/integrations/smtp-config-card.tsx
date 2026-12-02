"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Mail, Save, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { SmtpPublicConfig } from "@/features/system-settings/schema";

interface SmtpConfigCardProps {
  config: SmtpPublicConfig;
  defaultTestEmail: string;
  onUpdated: (next: SmtpPublicConfig) => void;
}

export function SmtpConfigCard({
  config,
  defaultTestEmail,
  onUpdated,
}: SmtpConfigCardProps) {
  const [mode, setMode] = React.useState<"simulated" | "smtp">(config.mode);
  const [host, setHost] = React.useState(config.host);
  const [port, setPort] = React.useState(String(config.port));
  const [secure, setSecure] = React.useState(config.secure);
  const [user, setUser] = React.useState(config.user);
  const [pass, setPass] = React.useState("");
  const [fromName, setFromName] = React.useState(config.fromName);
  const [fromAddress, setFromAddress] = React.useState(config.fromAddress);
  const [adminNotificationEmail, setAdminNotificationEmail] = React.useState(
    config.adminNotificationEmail,
  );
  const [testRedirectEmail, setTestRedirectEmail] = React.useState(
    config.testRedirectEmail,
  );
  const [testRecipient, setTestRecipient] = React.useState(defaultTestEmail);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/integrations/smtp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          host,
          port: Number(port) || 465,
          secure,
          user,
          pass: pass.trim() ? pass.trim() : undefined,
          fromName,
          fromAddress,
          adminNotificationEmail,
          testRedirectEmail,
        }),
      });
      const json = (await res.json()) as { data?: SmtpPublicConfig; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu cấu hình SMTP.");
        return;
      }
      onUpdated(json.data);
      setPass("");
      toast.success("Đã lưu cấu hình máy chủ Email SMTP.");
    } catch {
      toast.error("Lỗi kết nối khi lưu cấu hình SMTP.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSmtp() {
    if (testing) return;
    setTesting(true);
    try {
      const res = await fetch("/api/admin/integrations/smtp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail: testRecipient.trim() }),
      });
      const json = (await res.json()) as {
        data?: {
          verify: { ok: boolean; simulated: boolean; message: string };
          testMail: { ok: boolean; message: string } | null;
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Kiểm tra kết nối SMTP thất bại.");
        return;
      }
      if (!json.data.verify.ok) {
        toast.error(json.data.verify.message);
        return;
      }
      if (json.data.testMail) {
        if (json.data.testMail.ok) {
          toast.success(json.data.testMail.message);
        } else {
          toast.error(json.data.testMail.message);
        }
      } else {
        toast.success(json.data.verify.message);
      }
    } catch {
      toast.error("Lỗi mạng khi kiểm tra kết nối SMTP.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <section
      className="cic-surface-card space-y-4 p-4 sm:p-5"
      data-testid="smtp-config-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-brand-600" strokeWidth={1.75} />
          <h2 className="text-[15px] font-bold text-slate-900">
            Máy chủ Email (SMTP / Nodemailer)
          </h2>
          <InfoTooltip content="Dùng chung cho toàn bộ email hệ thống (Nhắc hạn tự động, Bàn giao NĐ 30, Mã OTP 6 số, Đặt lại mật khẩu và Phản hồi Hỗ trợ). Mật khẩu được mã hóa AES-256-GCM và giữ nguyên khi bạn để trống ô nhập." />
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
            mode === "smtp"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          {mode === "smtp" ? "Chế độ SMTP thật" : "Mô phỏng (SimulatedMailer)"}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="smtp-mode" className="label-cic">
              Chế độ vận hành
            </label>
            <select
              id="smtp-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as "simulated" | "smtp")}
              className="input-cic"
            >
              <option value="simulated">Mô phỏng (An toàn cho Demo/UAT)</option>
              <option value="smtp">SMTP thật (Production)</option>
            </select>
          </div>

          <div>
            <label htmlFor="smtp-host" className="label-cic">
              SMTP Host
            </label>
            <input
              id="smtp-host"
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="smtp.gmail.com"
              className="input-cic"
              required
            />
          </div>

          <div>
            <label htmlFor="smtp-port" className="label-cic">
              Cổng (Port)
            </label>
            <input
              id="smtp-port"
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              className="input-cic tabular-nums"
              required
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={secure}
                onChange={(e) => setSecure(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Kết nối TLS/SSL (Port 465)</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="smtp-user" className="label-cic">
              Tài khoản SMTP (Username)
            </label>
            <input
              id="smtp-user"
              type="text"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder="noreply@cic.com.vn"
              className="input-cic"
            />
          </div>

          <div>
            <label
              htmlFor="smtp-pass"
              className="label-cic inline-flex items-center gap-1"
            >
              <span>Mật khẩu ứng dụng (App Password)</span>
              <InfoTooltip content="Bí mật được mã hóa AES-256-GCM. Để trống nếu không muốn thay đổi mật khẩu đang lưu." />
            </label>
            <input
              id="smtp-pass"
              type="password"
              autoComplete="new-password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder={
                config.hasPassConfigured
                  ? `Đã cấu hình (${config.passMasked}) — để trống để giữ nguyên`
                  : "Nhập App Password mới..."
              }
              className="input-cic"
              data-testid="smtp-pass-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="smtp-from-name" className="label-cic">
              Tên hiển thị người gửi
            </label>
            <input
              id="smtp-from-name"
              type="text"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              className="input-cic"
              required
            />
          </div>

          <div>
            <label htmlFor="smtp-from-address" className="label-cic">
              Địa chỉ Email gửi đi
            </label>
            <input
              id="smtp-from-address"
              type="email"
              value={fromAddress}
              onChange={(e) => setFromAddress(e.target.value)}
              className="input-cic"
              required
            />
          </div>

          <div>
            <label htmlFor="smtp-admin-email" className="label-cic">
              Email nhận phản hồi (Reply-To)
            </label>
            <input
              id="smtp-admin-email"
              type="email"
              value={adminNotificationEmail}
              onChange={(e) => setAdminNotificationEmail(e.target.value)}
              placeholder="info@cic.com.vn"
              className="input-cic"
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5">
          <label
            htmlFor="smtp-test-redirect"
            className="label-cic inline-flex items-center gap-1.5 text-amber-800"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" strokeWidth={1.75} />
            <span>Chuyển hướng Email kiểm thử (Test Redirect Email)</span>
            <InfoTooltip content="Khi điền email này, MỌI thư đi (kể cả nhắc hạn và OTP Portal) sẽ tự động chuyển về hộp thư kiểm thử để chống gửi nhầm sang khách hàng thật lúc UAT. Xóa trống trước khi Go-Live." />
          </label>
          <input
            id="smtp-test-redirect"
            type="email"
            value={testRedirectEmail}
            onChange={(e) => setTestRedirectEmail(e.target.value)}
            placeholder="Để trống khi chạy Production (VD: uat-test@cic.com.vn)"
            className="input-cic mt-1 bg-white"
            data-testid="smtp-test-redirect-input"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="Email nhận thư kiểm tra..."
              className="input-cic h-9 w-56 text-xs"
              data-testid="smtp-test-recipient-input"
            />
            <button
              type="button"
              onClick={() => void handleTestSmtp()}
              disabled={testing}
              className="btn-secondary-cic h-9 text-xs"
              data-testid="smtp-test-btn"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>Kiểm tra &amp; Gửi thư thử</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary-cic"
            data-testid="save-smtp-btn"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" strokeWidth={1.75} />
            )}
            <span>Lưu cấu hình SMTP</span>
          </button>
        </div>
      </form>
    </section>
  );
}

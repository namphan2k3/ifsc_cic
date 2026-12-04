import "server-only";
import { siteConfig } from "@/config/site";
import { renderEmailTemplate } from "@/lib/email/template-renderer";
import { emailTemplatesService } from "@/features/email-templates/service";
import { emailLogsService } from "@/features/email-logs/service";

function resolvePortalBaseUrl(baseUrl?: string | null): string {
  const clean = baseUrl?.trim().replace(/\/+$/, "");
  if (clean && /^https?:\/\/.+/i.test(clean)) {
    return clean;
  }
  return siteConfig.legalIssuer.portalUrl;
}

export async function dispatchPortalOtpEmail(params: {
  customerId: string;
  email: string;
  recipientName: string;
  companyName: string;
  taxCode: string;
  otpCode: string;
}): Promise<void> {
  const template = await emailTemplatesService.getTemplateByCode("PORTAL_OTP");
  const subjectTpl =
    template?.isActive && template.subjectTemplate
      ? template.subjectTemplate
      : "[CIC] Mã xác thực OTP đăng nhập Cổng Khách hàng: {{otpCode}}";
  const bodyTpl =
    template?.isActive && template.bodyHtmlTemplate
      ? template.bodyHtmlTemplate
      : `<h2 style="margin:0 0 12px;font-size:16px;color:#0f172a;">Xin chào {{recipientName}},</h2><p style="margin:0 0 14px;color:#334155;">Sử dụng mã xác thực dưới đây để đăng nhập vào Cổng Quản lý Bản quyền Khách hàng CIC:</p><div style="text-align:center;margin:18px 0;"><span style="display:inline-block;padding:12px 28px;font-size:28px;font-weight:700;letter-spacing:8px;color:#ea580c;background:#fff7ed;border:1px solid #fdba74;border-radius:10px;">{{otpCode}}</span></div><p style="margin:0;font-size:12.5px;color:#64748b;">Mã có hiệu lực trong <strong>5 phút</strong> và chỉ dùng 1 lần. Tuyệt đối không chia sẻ mã này cho người khác.</p>`;

  const rendered = renderEmailTemplate(subjectTpl, bodyTpl, {
    recipientName: params.recipientName,
    companyName: params.companyName,
    taxCode: params.taxCode,
    otpCode: params.otpCode,
    portalUrl: siteConfig.legalIssuer.portalUrl,
    hotline: siteConfig.contact.hotline,
    supportEmail: siteConfig.contact.supportEmail,
  });

  await emailLogsService.dispatchAndSendEmail({
    customerId: params.customerId,
    templateId: template?.id ?? null,
    alertRuleId: null,
    recipientTo: params.email,
    recipientCc: null,
    subject: rendered.subject,
    bodyHtml: rendered.bodyHtml,
    triggerType: "portal_auth",
    triggerMilestoneDays: null,
  });
}

export async function dispatchPortalResetOrActivationEmail(params: {
  customerId: string;
  email: string;
  recipientName: string;
  companyName: string;
  taxCode: string;
  rawToken: string;
  baseUrl?: string | null;
  mode: "reset" | "activation";
}): Promise<void> {
  const origin = resolvePortalBaseUrl(params.baseUrl);
  const resetUrl = `${origin}/portal/reset-password?token=${encodeURIComponent(params.rawToken)}`;

  const template = await emailTemplatesService.getTemplateByCode(
    "PORTAL_RESET_PASSWORD",
  );

  const defaultSubject =
    params.mode === "activation"
      ? "[CIC] Kích hoạt tài khoản & thiết lập mật khẩu Cổng Khách hàng"
      : "[CIC] Yêu cầu đặt lại mật khẩu Cổng Khách hàng";
  const defaultBody =
    params.mode === "activation"
      ? `<h2 style="margin:0 0 12px;font-size:16px;color:#0f172a;">Xin chào {{recipientName}} — {{companyName}},</h2><p style="margin:0 0 14px;color:#334155;">Tài khoản quản trị bản quyền của Quý đơn vị (MST: <strong>{{taxCode}}</strong>) đã sẵn sàng trên Cổng Khách hàng CIC. Bấm nút bên dưới để thiết lập mật khẩu đăng nhập (liên kết dùng 1 lần trong 24 giờ):</p><div style="text-align:center;margin:20px 0;"><a href="{{resetUrl}}" style="display:inline-block;padding:11px 24px;background:#ea580c;color:#ffffff;font-weight:600;border-radius:8px;text-decoration:none;">Thiết lập mật khẩu ngay</a></div><p style="margin:0;font-size:12.5px;color:#64748b;">Hoặc Quý khách có thể đăng nhập nhanh bằng Email OTP 6 chữ số tại <a href="{{portalUrl}}" style="color:#ea580c;font-weight:600;">{{portalUrl}}</a>.</p>`
      : `<h2 style="margin:0 0 12px;font-size:16px;color:#0f172a;">Xin chào {{recipientName}},</h2><p style="margin:0 0 14px;color:#334155;">Hệ thống nhận được yêu cầu đặt lại mật khẩu cho tài khoản Cổng Khách hàng CIC của bạn. Bấm vào nút bên dưới để thiết lập mật khẩu mới (liên kết có hiệu lực trong 24 giờ và chỉ dùng 1 lần):</p><div style="text-align:center;margin:20px 0;"><a href="{{resetUrl}}" style="display:inline-block;padding:11px 24px;background:#ea580c;color:#ffffff;font-weight:600;border-radius:8px;text-decoration:none;">Đặt lại mật khẩu ngay</a></div><p style="margin:0;font-size:12.5px;color:#64748b;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>`;

  const subjectTpl =
    params.mode === "reset" && template?.isActive && template.subjectTemplate
      ? template.subjectTemplate
      : defaultSubject;
  const bodyTpl =
    params.mode === "reset" && template?.isActive && template.bodyHtmlTemplate
      ? template.bodyHtmlTemplate
      : defaultBody;

  const rendered = renderEmailTemplate(subjectTpl, bodyTpl, {
    recipientName: params.recipientName,
    companyName: params.companyName,
    taxCode: params.taxCode,
    resetUrl,
    portalUrl: origin,
    hotline: siteConfig.contact.hotline,
    supportEmail: siteConfig.contact.supportEmail,
  });

  await emailLogsService.dispatchAndSendEmail({
    customerId: params.customerId,
    templateId: template?.id ?? null,
    alertRuleId: null,
    recipientTo: params.email,
    recipientCc: null,
    subject: rendered.subject,
    bodyHtml: rendered.bodyHtml,
    triggerType: "portal_auth",
    triggerMilestoneDays: null,
  });
}

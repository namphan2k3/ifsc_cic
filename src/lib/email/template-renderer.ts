import { siteConfig } from "@/config/site";
import {
  buildKeysTableHtml,
  escapeHtml,
  renderCicEmailWrapper,
} from "./cic-email-wrapper";

export interface TemplateVariableMeta {
  key: string;
  label: string;
  isTrustedHtml?: boolean;
}

/**
 * Whitelisted template variables displayed in `/admin/email-templates` for 1-click insertion.
 * Every variable except server-built `keysTableHtml` is strictly HTML-escaped (`BR-5.3.5`).
 */
export const EMAIL_TEMPLATE_VARIABLES: readonly TemplateVariableMeta[] = [
  { key: "companyName", label: "Tên đơn vị khách hàng" },
  { key: "taxCode", label: "Mã số thuế (MST)" },
  { key: "recipientName", label: "Tên người nhận" },
  { key: "saleOwnerName", label: "Sale phụ trách" },
  { key: "saleOwnerEmail", label: "Email Sale phụ trách" },
  { key: "milestoneLabel", label: "Nhãn mốc cảnh báo (VD: Trước 30 ngày)" },
  { key: "totalKeysCount", label: "Tổng số Key trong đợt" },
  { key: "keysTableHtml", label: "Bảng HTML danh sách Key (tự động)", isTrustedHtml: true },
  { key: "docNumber", label: "Số Biên bản NĐ 30" },
  { key: "verifyUrl", label: "Link tra cứu QR xác thực" },
  { key: "portalUrl", label: "Link Cổng Khách hàng" },
  { key: "otpCode", label: "Mã OTP 6 chữ số" },
  { key: "resetUrl", label: "Link đặt lại mật khẩu 1 lần" },
  { key: "ticketCode", label: "Mã yêu cầu hỗ trợ" },
  { key: "ticketSubject", label: "Tiêu đề yêu cầu hỗ trợ" },
  { key: "ticketStatusLabel", label: "Trạng thái xử lý yêu cầu" },
  { key: "adminReply", label: "Nội dung phản hồi từ CIC" },
  { key: "hotline", label: "Hotline hỗ trợ CIC" },
  { key: "supportEmail", label: "Email hỗ trợ CIC" },
] as const;

const TRUSTED_HTML_KEYS = new Set(
  EMAIL_TEMPLATE_VARIABLES.filter((v) => v.isTrustedHtml).map((v) => v.key),
);

export function getSamplePreviewVariables(): Record<string, string> {
  const sampleTable = buildKeysTableHtml([
    {
      companyName: "CÔNG TY ĐIỆN LỰC TIỀN GIANG",
      productName: "Phần mềm SketchUp Studio – 12 tháng",
      keyCode: "SKP-2025-STU-22C9-5501",
      expiredAtLabel: "18/12/2026",
      statusLabel: "Sắp hết hạn (còn 16 ngày)",
      pcInfo: "PC-TK-11 · Nguyễn Hoài Nam",
    },
    {
      companyName: "CÔNG TY ĐIỆN LỰC BÌNH THUẬN",
      productName: "Phần mềm CAD chuyên ngành 2025",
      keyCode: "CAD-2025-PRO-0001",
      expiredAtLabel: "01/10/2026",
      statusLabel: "Đã quá hạn 30 ngày",
      pcInfo: "Chưa gán máy",
    },
  ]);

  return {
    companyName: "CÔNG TY ĐIỆN LỰC TIỀN GIANG",
    taxCode: "0300942001-020",
    recipientName: "Phạm Hoàng Nam",
    saleOwnerName: "Lê Minh Tuấn",
    saleOwnerEmail: "tuan.lm@cic.com.vn",
    milestoneLabel: "Trước khi hết hạn 30 ngày",
    totalKeysCount: "2",
    keysTableHtml: sampleTable,
    docNumber: "02/2026/BBBG-CIC",
    verifyUrl: `${siteConfig.legalIssuer.portalUrl}/verify/CIC-2026-DEMO88`,
    portalUrl: siteConfig.legalIssuer.portalUrl,
    otpCode: "482916",
    resetUrl: `${siteConfig.legalIssuer.portalUrl}/reset-password?token=demo-token`,
    ticketCode: "YC-2026-0002",
    ticketSubject: "Báo giá gia hạn phần mềm 12 tháng",
    ticketStatusLabel: "Đã xử lý",
    adminReply: "CIC đã gửi báo giá gia hạn kèm ưu đãi khách hàng thân thiết qua email phụ trách.",
    hotline: siteConfig.contact.hotline,
    supportEmail: siteConfig.contact.supportEmail,
  };
}

/**
 * Normalizes & sanitizes Email Template HTML edited via RichTextBox (Tiptap) or raw HTML:
 * 1. Strips dangerous active tags (`<script>`, `<iframe>`, `<object>`, `<embed>`) and inline `on*=` handlers / `javascript:` URLs.
 * 2. Restores URL-encoded template variables inside links (`%7B%7BportalUrl%7D%7D` -> `{{portalUrl}}`).
 * 3. Unwraps `<p>{{keysTableHtml}}</p>` so dynamic server-built `<table>` is never nested inside `<p>` on Gmail/Outlook.
 */
export function normalizeEmailTemplateHtml(rawHtml: string): string {
  let html = rawHtml.trim();
  if (!html) return "";

  // Strip dangerous script/iframe/object/embed tags and inline JS event handlers
  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<(?:iframe|object|embed)\b[^>]*>[\s\S]*?<\/(?:iframe|object|embed)>/gi, "")
    .replace(/<(?:iframe|object|embed)\b[^>]*\/?>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1="#"');

  // Restore URL-encoded placeholders produced by rich text link dialogs (`%7B%7Bvar%7D%7D` -> `{{var}}`)
  html = html.replace(/%7B%7B\s*([a-zA-Z0-9_]+)\s*%7D%7D/gi, "{{$1}}");

  // Unwrap standalone `<p>{{keysTableHtml}}</p>` (invalid nested table in paragraph)
  html = html.replace(
    /<p\b[^>]*>\s*(\{\{\s*keysTableHtml\s*\}\})\s*<\/p>/gi,
    "$1",
  );

  return html;
}

/**
 * Interpolates `{{varName}}` safely (`BR-5.3.5`):
 * - Subject is interpolated as plain text (no HTML tags injected).
 * - Body HTML escapes 100% of plain-text tokens via `escapeHtml`; only server-built
 *   `keysTableHtml` is inserted raw.
 * - Normalizes rich-text HTML quirks (`%7B%7B...%7D%7D`, `<p>{{keysTableHtml}}</p>`).
 * - Wraps body in the official CIC corporate layout unless already a full HTML document.
 */
export function renderEmailTemplate(
  subjectTemplate: string,
  bodyHtmlTemplate: string,
  variables: Record<string, string | number | null | undefined>,
): { subject: string; bodyHtml: string } {
  const merged: Record<string, string> = {
    portalUrl: siteConfig.legalIssuer.portalUrl,
    hotline: siteConfig.contact.hotline,
    supportEmail: siteConfig.contact.supportEmail,
  };

  for (const [key, val] of Object.entries(variables)) {
    if (val !== undefined && val !== null) {
      merged[key] = String(val);
    }
  }

  const subject = subjectTemplate.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (match, token: string) => (token in merged ? merged[token] ?? "" : match),
  );

  const normalizedBodyTemplate = normalizeEmailTemplateHtml(bodyHtmlTemplate);

  const interpolatedBody = normalizedBodyTemplate.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (match, token: string) => {
      if (!(token in merged)) return match;
      const val = merged[token] ?? "";
      return TRUSTED_HTML_KEYS.has(token) ? val : escapeHtml(val);
    },
  );

  const isFullDoc = /<!DOCTYPE\s+html/i.test(interpolatedBody);
  const bodyHtml = isFullDoc
    ? interpolatedBody
    : renderCicEmailWrapper(subject, interpolatedBody);

  return { subject, bodyHtml };
}

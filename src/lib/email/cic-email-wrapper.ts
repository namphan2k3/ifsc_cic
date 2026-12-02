import { siteConfig } from "@/config/site";

export function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailKeyTableRow {
  companyName?: string | null;
  productName: string;
  keyCode: string;
  expiredAtLabel: string;
  statusLabel: string;
  pcInfo?: string | null;
}

/**
 * Generates an XSS-safe HTML table for `{{keysTableHtml}}` (`BR-5.3.5`).
 * Every single cell is HTML-escaped on the server before joining.
 */
export function buildKeysTableHtml(
  rows: EmailKeyTableRow[],
  options?: { includeCompanyColumn?: boolean },
): string {
  const showCompany = options?.includeCompanyColumn === true;

  if (rows.length === 0) {
    return `<p style="color:#64748b;font-size:13px;margin:12px 0;">Không có bản ghi bản quyền nào trong danh sách.</p>`;
  }

  const headerCols = [
    `<th style="padding:9px 10px;text-align:center;border:1px solid #e2e8f0;background:#f1f5f9;font-size:11px;color:#475569;text-transform:uppercase;">TT</th>`,
    showCompany
      ? `<th style="padding:9px 10px;text-align:left;border:1px solid #e2e8f0;background:#f1f5f9;font-size:11px;color:#475569;text-transform:uppercase;">Khách hàng</th>`
      : "",
    `<th style="padding:9px 10px;text-align:left;border:1px solid #e2e8f0;background:#f1f5f9;font-size:11px;color:#475569;text-transform:uppercase;">Phần mềm</th>`,
    `<th style="padding:9px 10px;text-align:left;border:1px solid #e2e8f0;background:#f1f5f9;font-size:11px;color:#475569;text-transform:uppercase;">Mã License Key</th>`,
    `<th style="padding:9px 10px;text-align:left;border:1px solid #e2e8f0;background:#f1f5f9;font-size:11px;color:#475569;text-transform:uppercase;">Thời hạn / Trạng thái</th>`,
  ]
    .filter(Boolean)
    .join("");

  const bodyRows = rows
    .map((row, idx) => {
      const pcNote = row.pcInfo
        ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">Máy: ${escapeHtml(row.pcInfo)}</div>`
        : "";
      const companyCell = showCompany
        ? `<td style="padding:9px 10px;border:1px solid #e2e8f0;font-size:12.5px;color:#0f172a;font-weight:600;">${escapeHtml(row.companyName ?? "—")}</td>`
        : "";

      return `
        <tr>
          <td style="padding:9px 10px;text-align:center;border:1px solid #e2e8f0;font-size:12px;color:#64748b;">${idx + 1}</td>
          ${companyCell}
          <td style="padding:9px 10px;border:1px solid #e2e8f0;font-size:12.5px;color:#0f172a;font-weight:500;">${escapeHtml(row.productName)}${pcNote}</td>
          <td style="padding:9px 10px;border:1px solid #e2e8f0;font-size:12px;color:#334155;font-weight:600;word-break:break-all;">${escapeHtml(row.keyCode)}</td>
          <td style="padding:9px 10px;border:1px solid #e2e8f0;font-size:12px;color:#334155;">
            <div style="font-weight:600;color:#0f172a;">${escapeHtml(row.expiredAtLabel)}</div>
            <div style="font-size:11px;color:#ea580c;margin-top:2px;">${escapeHtml(row.statusLabel)}</div>
          </td>
        </tr>
      `.trim();
    })
    .join("");

  return `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;width:100%;margin:16px 0;font-family:Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
      <thead><tr>${headerCols}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `.trim();
}

/**
 * Corporate CIC HTML Email Layout aligned with `cic-web` brand header & footer.
 */
export function renderCicEmailWrapper(title: string, contentHtml: string): string {
  const safeTitle = escapeHtml(title);
  const safeCompanyUpper = escapeHtml(siteConfig.legalIssuer.companyFullUpper);
  const safeAddress = escapeHtml(siteConfig.legalIssuer.address);
  const safeHotline = escapeHtml(siteConfig.contact.hotline);
  const safeEmail = escapeHtml(siteConfig.contact.supportEmail);
  const safeWebsite = escapeHtml(siteConfig.contact.website);
  const safePortalUrl = escapeHtml(siteConfig.legalIssuer.portalUrl);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;line-height:1.6;color:#1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:640px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a8a 0%,#0f172a 100%);padding:26px 28px;text-align:center;border-bottom:4px solid #ea580c;">
              <div style="display:inline-block;padding:6px 14px;background-color:rgba(255,255,255,0.1);border-radius:8px;border:1px solid rgba(255,255,255,0.2);margin-bottom:10px;">
                <span style="color:#f97316;font-weight:900;font-size:18px;letter-spacing:2px;">CIC</span>
                <span style="color:#ffffff;font-weight:600;font-size:12px;margin-left:6px;letter-spacing:0.5px;">LICENSE MANAGEMENT</span>
              </div>
              <h1 style="color:#ffffff;font-size:16px;font-weight:700;margin:0;letter-spacing:0.2px;">${safeCompanyUpper}</h1>
              <p style="color:#cbd5e1;font-size:11.5px;margin:4px 0 0;text-transform:uppercase;letter-spacing:0.8px;">Cổng Quản lý Tài sản Bản quyền Phần mềm</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px;font-size:14px;color:#1e293b;">
              ${contentHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:20px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.65;">
              <strong style="color:#0f172a;font-size:12.5px;">${safeCompanyUpper}</strong><br/>
              Trụ sở: ${safeAddress}<br/>
              Hotline hỗ trợ: <strong style="color:#ea580c;">${safeHotline}</strong> · Email: <a href="mailto:${safeEmail}" style="color:#0284c7;text-decoration:none;">${safeEmail}</a><br/>
              Cổng Khách hàng: <a href="${safePortalUrl}" style="color:#0284c7;text-decoration:none;">${safePortalUrl}</a> · Website: <a href="${safeWebsite}" style="color:#0284c7;text-decoration:none;">${safeWebsite}</a>
              <div style="margin-top:12px;padding-top:10px;border-top:1px dashed #cbd5e1;font-size:11px;color:#94a3b8;text-align:center;">
                Email được gửi tự động từ Hệ thống Quản lý Bản quyền CIC.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

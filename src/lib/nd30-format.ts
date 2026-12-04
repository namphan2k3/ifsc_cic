/**
 * Formatting helpers strictly adhering to Appendix I of Decree 30/2020/NĐ-CP
 * (Vietnamese Government standard on clerical work & administrative documents)
 * for Software License Handover Minutes (`BBBG-CIC`) and Usage Certificates (`GXN-CIC`).
 */

import { siteConfig } from "@/config/site";

export type LegalDocSuffix = "BBBG-CIC" | "GXN-CIC";

/**
 * Formats official document numbering per Clause 3, Section II, Appendix I of Decree 30/2020/NĐ-CP:
 * Numbers smaller than 10 MUST be prefixed with a leading `0` (e.g. `05/2026/BBBG-CIC`).
 */
export function formatNd30DocNumber(
  sequenceNumber: number,
  year: number,
  suffix: LegalDocSuffix,
): string {
  const seqStr = sequenceNumber < 10 ? `0${sequenceNumber}` : String(sequenceNumber);
  return `${seqStr}/${year}/${suffix}`;
}

/**
 * Formats place and issue date per Point b, Clause 4, Section II, Appendix I of Decree 30/2020/NĐ-CP:
 * - Days `< 10` MUST have leading `0` (`ngày 01` .. `ngày 09`).
 * - Months `1` and `2` MUST have leading `0` (`tháng 01`, `tháng 02`), while months `3..12` do NOT (`tháng 3` .. `tháng 12`).
 * Example: `Hà Nội, ngày 05 tháng 02 năm 2026` / `Hà Nội, ngày 05 tháng 12 năm 2026`.
 */
export function formatNd30PlaceAndDate(place: string, dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const day = d.getUTCDate();
  const month = d.getUTCMonth() + 1;
  const year = d.getUTCFullYear();

  const dayStr = day < 10 ? `0${day}` : String(day);
  const monthStr = month <= 2 ? `0${month}` : String(month);
  const cleanPlace = place.trim() || "Hà Nội";

  return `${cleanPlace}, ngày ${dayStr} tháng ${monthStr} năm ${year}`;
}

/**
 * Masks the middle portion of a license key for `masked` handover documents and internal audit PDFs,
 * preserving only leading and trailing segments for visual cross-check without leaking the secret key.
 */
export function maskLicenseKeyForDocument(keyCode: string): string {
  const clean = keyCode.trim();
  if (clean.length <= 8) {
    return "••••••••";
  }
  const head = clean.slice(0, 4);
  const tail = clean.slice(-4);
  return `${head}-••••-••••-${tail}`;
}

function formatDateShortVn(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Generates standard Decree 30/2020/NĐ-CP legal basis lines for prefill & fallback.
 */
export function buildDefaultNd30LegalBases(params: {
  docType: "handover_minute" | "usage_certificate";
  companyName: string;
  contractCode?: string | null;
  signedDate?: string | null;
}): string[] {
  const bases: string[] = [];
  if (params.docType === "handover_minute") {
    bases.push(
      "Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015 và Luật Sở hữu trí tuệ hiện hành;",
    );
  }
  const targetName = params.companyName.trim() || "Đơn vị thụ hưởng";
  if (params.contractCode) {
    const datePart = params.signedDate ? ` ký ngày ${formatDateShortVn(params.signedDate)}` : "";
    bases.push(
      `Căn cứ Hợp đồng kinh tế số ${params.contractCode}${datePart} giữa ${siteConfig.companyFullName} và ${targetName} về việc cung cấp bản quyền phần mềm.`,
    );
  } else {
    bases.push(
      `Căn cứ nhu cầu bàn giao và xác nhận bản quyền phần mềm chính hãng giữa ${siteConfig.companyFullName} và ${targetName}.`,
    );
  }
  return bases;
}

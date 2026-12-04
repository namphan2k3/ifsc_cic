/**
 * Formatting helpers strictly adhering to Appendix I of Decree 30/2020/NĐ-CP
 * (Vietnamese Government standard on clerical work & administrative documents)
 * for Software License Handover Minutes (`BBBG-CIC`) and Usage Certificates (`GXN-CIC`).
 */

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

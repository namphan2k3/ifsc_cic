/**
 * ERP-Ready Natural Key Normalization, Smart-Paste Sanitizer & Non-Destructive Merge Utilities.
 * Ensures records created manually or via Clipboard/Excel Import today match 1-to-1
 * when CRM/ERP synchronization is enabled in a future phase.
 */

export type DataOrigin = "manual" | "excel_import" | "erp_sync";

/**
 * Normalizes enterprise tax codes (MST) including branch suffixes (e.g. `0300942001-020`)
 * so manual entries and future ERP records never create duplicate customers.
 */
export function normalizeTaxCode(raw: string): string {
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, " ")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[–—]/g, "-")
    .toUpperCase();

  if (/^\d{13}$/.test(cleaned)) {
    return `${cleaned.slice(0, 10)}-${cleaned.slice(10)}`;
  }
  return cleaned;
}

/**
 * Extracts the 10-digit parent enterprise tax code when given a 13-digit branch tax code (`XXXXXXXXXX-XXX`).
 */
export function extractParentTaxCode(normalizedTaxCode: string): string {
  const match = /^(\d{10})-\d{3}$/.exec(normalizedTaxCode);
  return match?.[1] ?? normalizedTaxCode;
}

/**
 * Normalizes contract reference codes (e.g. `HĐ_424/DCS_CIC_2026`).
 */
export function normalizeContractCode(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

/**
 * Sanitizes license key strings copied from Email, PDF, or Excel (`Smart Paste`):
 * strips zero-width invisible characters (`\u200B..\uFEFF`), non-breaking spaces (`\u00A0`),
 * and surrounding spreadsheet quotes.
 */
export function normalizeLicenseKeyCode(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

export interface SanitizedLicenseKeyResult {
  raw: string;
  cleaned: string;
  canonical: string;
  hadHiddenChars: boolean;
  hasVietnameseDiacritics: boolean;
}

/**
 * Full Smart-Paste sanitizer (`BR-3.1.1`): strips zero-width/control characters,
 * non-breaking spaces (`\u00A0`), and spreadsheet quotes; preserves original case for display
 * while producing `canonical` (`UPPER(key_code)`) for case-insensitive duplicate detection.
 */
export function sanitizeLicenseKey(raw: string): SanitizedLicenseKeyResult {
  const hadHiddenChars = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF\u00A0]/.test(
    raw,
  );
  const cleaned = normalizeLicenseKeyCode(raw);
  return {
    raw,
    cleaned,
    canonical: cleaned.toUpperCase(),
    hadHiddenChars,
    hasVietnameseDiacritics: hasVietnameseDiacriticsInKey(cleaned),
  };
}

export function canonicalKeyCode(keyCode: string): string {
  return normalizeLicenseKeyCode(keyCode).toUpperCase();
}

/**
 * Detects accidental Vietnamese diacritics typed via Telex/VNI inside a license key (e.g. `PRÔ` instead of `PRO`).
 */
export function hasVietnameseDiacriticsInKey(keyCode: string): boolean {
  return /[À-ỹà-ỹĐđ]/.test(keyCode);
}

/**
 * Normalizes standard 48-bit MAC addresses into `XX-XX-XX-XX-XX-XX` uppercase format,
 * while safely preserving custom vendor HostIDs / Disk Serials unchanged.
 */
export function normalizeMacOrHostId(raw: string): string {
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "").trim();
  const hexOnly = cleaned.replace(/[:-]/g, "");
  if (/^[0-9a-fA-F]{12}$/.test(hexOnly)) {
    return (hexOnly.toUpperCase().match(/.{1,2}/g) ?? []).join("-");
  }
  return cleaned.toUpperCase();
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const ESCAPED_FORMULA_PREFIX_RE = /^'(?=[=+\-@\t\r])/;

/**
 * Escapes a single CSV cell safely against Excel Formula Injection (`BR-4.2.3`)
 * and wraps in double quotes per RFC 4180.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Symmetric unescape for round-trip CSV Export -> Edit -> Import (`Phase 4 Section 7 #5`):
 * Strips exactly 1 leading single quote only if immediately followed by a formula-trigger char,
 * preventing `'+84909...` -> `''+84909...` accumulation across import/export cycles.
 */
export function unescapeCsvCell(value: string): string {
  const trimmed = value.trim();
  return trimmed.replace(ESCAPED_FORMULA_PREFIX_RE, "");
}

export function buildCsvDocument(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

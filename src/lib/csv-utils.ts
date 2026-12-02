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

/**
 * Smart MAC address normalizer (`BR-4.2.2`):
 * - If stripping `:`, `-`, `.`, spaces leaves exact 12 hex chars -> formats as `XX-XX-XX-XX-XX-XX`.
 * - Otherwise preserves custom `HostID / Disk Serial` without hard-blocking.
 */
export function normalizeMacAddress(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hexOnly = trimmed.replace(/[:\-.\s]/g, "");
  if (/^[0-9a-fA-F]{12}$/.test(hexOnly)) {
    const upper = hexOnly.toUpperCase();
    return `${upper.slice(0, 2)}-${upper.slice(2, 4)}-${upper.slice(4, 6)}-${upper.slice(6, 8)}-${upper.slice(8, 10)}-${upper.slice(10, 12)}`;
  }
  return trimmed;
}

function parseSingleCsvLine(line: string, delimiter: "," | ";" | "\t"): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(unescapeCsvCell(current));
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(unescapeCsvCell(current));
  return cells;
}

/**
 * Parses CSV or Excel TSV clipboard text into rows with symmetric `unescapeCsvCell()`.
 */
export function parseDelimitedTable(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  const rawLines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return [];

  const first = rawLines[0] ?? "";
  let delimiter: "," | ";" | "\t" = ",";
  if (first.includes("\t")) {
    delimiter = "\t";
  } else if (!first.includes(",") && first.includes(";")) {
    delimiter = ";";
  }

  return rawLines.map((line) => parseSingleCsvLine(line, delimiter));
}

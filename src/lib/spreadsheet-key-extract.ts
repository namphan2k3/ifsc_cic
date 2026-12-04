import { parseDelimitedTable } from "@/lib/csv-utils";

const HEADER_KEYWORDS = [
  "key",
  "key_code",
  "keycode",
  "license",
  "serial",
  "ma key",
  "mã key",
  "ma ban quyen",
  "mã bản quyền",
  "ma kich hoat",
  "mã kích hoạt",
];

function isLikelyKeyHeader(cell: string): boolean {
  const lower = cell.trim().toLowerCase();
  return HEADER_KEYWORDS.some((kw) => lower === kw || lower.includes(kw));
}

function extractKeysFromGrid(rows: string[][]): string[] {
  if (rows.length === 0) return [];
  const firstRow = rows[0] ?? [];
  const headerColIdx = firstRow.findIndex((cell) => isLikelyKeyHeader(cell));
  const hasHeader = headerColIdx >= 0;
  const colIdx = hasHeader ? headerColIdx : 0;
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const keys: string[] = [];
  for (const row of dataRows) {
    const val = (row[colIdx] ?? "").trim();
    if (val.length > 0) {
      keys.push(val);
    }
  }
  return keys;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Trình duyệt chưa hỗ trợ giải nén trực tiếp tệp .xlsx. Vui lòng xuất sang .csv hoặc dán trực tiếp.");
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy.buffer])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function unzipXlsxEntries(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8");

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error("Tệp .xlsx không đúng cấu trúc nén hợp lệ.");
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const files = new Map<string, string>();

  for (let idx = 0; idx < cdEntries; idx += 1) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    const isTarget =
      fileName === "xl/sharedStrings.xml" ||
      /^xl\/worksheets\/sheet\d+\.xml$/i.test(fileName);
    if (!isTarget) continue;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    let unpacked: Uint8Array;
    if (method === 0) {
      unpacked = rawSlice;
    } else if (method === 8) {
      unpacked = await inflateRawBytes(rawSlice);
    } else {
      continue;
    }
    files.set(fileName, decoder.decode(unpacked));
  }
  return files;
}

function columnRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function parseXlsxXmlToGrid(entries: Map<string, string>): string[][] {
  const parser = new DOMParser();
  const sharedStrings: string[] = [];
  const ssXml = entries.get("xl/sharedStrings.xml");
  if (ssXml) {
    const doc = parser.parseFromString(ssXml, "application/xml");
    const sis = Array.from(doc.getElementsByTagName("si"));
    for (const si of sis) {
      const texts = Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "");
      sharedStrings.push(texts.join(""));
    }
  }

  const sheetKey =
    entries.has("xl/worksheets/sheet1.xml")
      ? "xl/worksheets/sheet1.xml"
      : Array.from(entries.keys())
          .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
          .sort()[0];
  if (!sheetKey) {
    throw new Error("Không tìm thấy trang tính dữ liệu trong tệp Excel.");
  }

  const sheetDoc = parser.parseFromString(entries.get(sheetKey) ?? "", "application/xml");
  const rowNodes = Array.from(sheetDoc.getElementsByTagName("row"));
  const grid: string[][] = [];

  for (const rowNode of rowNodes) {
    const rowValues: string[] = [];
    const cellNodes = Array.from(rowNode.getElementsByTagName("c"));
    for (const cell of cellNodes) {
      const ref = cell.getAttribute("r") ?? "";
      const colIdx = ref ? columnRefToIndex(ref) : rowValues.length;
      const cellType = cell.getAttribute("t");
      let value = "";
      if (cellType === "s") {
        const idxText = cell.getElementsByTagName("v")[0]?.textContent ?? "";
        const idx = Number.parseInt(idxText, 10);
        value = Number.isNaN(idx) ? "" : (sharedStrings[idx] ?? "");
      } else if (cellType === "inlineStr") {
        value = Array.from(cell.getElementsByTagName("t"))
          .map((t) => t.textContent ?? "")
          .join("");
      } else {
        value = cell.getElementsByTagName("v")[0]?.textContent ?? "";
      }
      while (rowValues.length < colIdx) rowValues.push("");
      rowValues[colIdx] = value.trim();
    }
    if (rowValues.some((v) => v.length > 0)) {
      grid.push(rowValues);
    }
  }
  return grid;
}

/**
 * Extracts raw License Keys (one per line) from an uploaded `.csv`, `.tsv`, `.txt`, or `.xlsx` file.
 * Runs 100% client-side with zero external spreadsheet dependencies.
 */
export async function extractLicenseKeysFromSpreadsheetFile(file: File): Promise<{
  keys: string[];
  rawText: string;
}> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".xlsx")) {
    const buffer = await file.arrayBuffer();
    const entries = await unzipXlsxEntries(buffer);
    const grid = parseXlsxXmlToGrid(entries);
    const keys = extractKeysFromGrid(grid);
    return { keys, rawText: keys.join("\n") };
  }

  if (lowerName.endsWith(".csv") || lowerName.endsWith(".tsv") || lowerName.endsWith(".txt")) {
    const text = await file.text();
    const grid = parseDelimitedTable(text);
    const keys = extractKeysFromGrid(grid);
    return { keys, rawText: keys.join("\n") };
  }

  throw new Error("Chỉ hỗ trợ tệp định dạng .xlsx, .csv hoặc .txt.");
}

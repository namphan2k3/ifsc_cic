import "server-only";
import {
  getKeyPoolRepository,
  getLicenseKeyRepository,
  getProductRepository,
} from "@/lib/repo-factory";
import { sanitizeLicenseKey } from "@/lib/erp-seam";
import { maskLicenseKeyForDocument } from "@/lib/nd30-format";
import {
  BulkRetireKeyPoolSchema,
  BulkUpdateKeyPoolSchema,
  KeyPoolPreviewResultSchema,
  KeyPoolSmartPasteInputSchema,
  UpdateKeyPoolItemSchema,
  type KeyPoolFifoRequest,
  type KeyPoolItem,
  type KeyPoolListItem,
  type KeyPoolPreviewResult,
  type KeyPoolPreviewRow,
} from "./schema";
import type { KeyPoolFilter } from "./repository";

const MAX_SMART_PASTE_LINES = 2000;
const MIN_KEY_LENGTH = 5;

export interface ListKeyPoolOptions {
  /** Masks `keyCode` for roles without raw-key visibility (e.g. `sales_viewer`). */
  maskKeys?: boolean;
}

export interface KeyPoolCommitResult {
  insertedCount: number;
  skippedCount: number;
  items: KeyPoolListItem[];
}

export const keyPoolService = {
  async listKeyPool(
    filter?: KeyPoolFilter,
    options?: ListKeyPoolOptions,
  ): Promise<KeyPoolListItem[]> {
    const repo = getKeyPoolRepository();
    const productRepo = getProductRepository();

    const [items, products] = await Promise.all([
      repo.findAll(filter),
      productRepo.findAll(),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const shouldMask = options?.maskKeys === true;

    return items.map((item) => {
      const product = productMap.get(item.productId);
      const displayItem: KeyPoolItem = shouldMask
        ? { ...item, keyCode: maskLicenseKeyForDocument(item.keyCode) }
        : item;

      return {
        item: displayItem,
        productCode: product?.code ?? "UNKNOWN",
        productName: product?.name ?? "Sản phẩm không xác định",
        vendorName: product?.vendorName ?? "—",
        expiryMode: product?.expiryMode ?? "fixed_months",
        isMasked: shouldMask,
      };
    });
  },

  /**
   * Step 1 of Smart Paste (`Dry-Run Preview`):
   * Sanitizes invisible characters, skips empty lines, detects in-batch duplicates (`UPPER(key_code)`),
   * existing active keys in `cic_license.key_pool`, Vietnamese diacritics, and malformed keys.
   */
  async previewSmartPaste(
    rawInput: unknown,
    externalActiveCanonicalCodes?: ReadonlySet<string>,
  ): Promise<KeyPoolPreviewResult> {
    const parsed = KeyPoolSmartPasteInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.");
    }

    const productRepo = getProductRepository();
    const product = await productRepo.findById(parsed.data.productId);
    if (!product) {
      throw new Error("Sản phẩm phần mềm được chọn không tồn tại.");
    }

    const rawLines = parsed.data.rawText.split(/\r?\n/);
    const nonEmptyEntries: Array<{
      lineNumber: number;
      raw: string;
      cleaned: string;
      canonical: string;
      hadHiddenChars: boolean;
      hasVietnameseDiacritics: boolean;
    }> = [];

    for (let i = 0; i < rawLines.length; i += 1) {
      const line = rawLines[i] ?? "";
      const sanitized = sanitizeLicenseKey(line);
      if (sanitized.cleaned.length === 0) continue;
      nonEmptyEntries.push({
        lineNumber: i + 1,
        raw: line,
        cleaned: sanitized.cleaned,
        canonical: sanitized.canonical,
        hadHiddenChars: sanitized.hadHiddenChars,
        hasVietnameseDiacritics: sanitized.hasVietnameseDiacritics,
      });
    }

    if (nonEmptyEntries.length === 0) {
      throw new Error("Không có dòng mã License Key nào hợp lệ sau khi lọc dòng trống.");
    }
    if (nonEmptyEntries.length > MAX_SMART_PASTE_LINES) {
      throw new Error(`Mỗi lần dán tối đa ${MAX_SMART_PASTE_LINES} dòng mã Key.`);
    }

    const repo = getKeyPoolRepository();
    const canonicalList = nonEmptyEntries.map((e) => e.canonical);
    const [existingInPool, existingInCustomerKeys] = await Promise.all([
      repo.findActiveCanonicalCodes(canonicalList),
      getLicenseKeyRepository().findActiveCicCanonicalCodes(canonicalList),
    ]);

    const seenFirstLineByCanonical = new Map<string, number>();
    const rows: KeyPoolPreviewRow[] = [];

    let validCount = 0;
    let duplicateInBatchCount = 0;
    let duplicateInDbCount = 0;
    let warningOrInvalidCount = 0;

    for (const entry of nonEmptyEntries) {
      if (entry.hasVietnameseDiacritics) {
        warningOrInvalidCount += 1;
        rows.push({
          lineNumber: entry.lineNumber,
          raw: entry.raw,
          cleanedKeyCode: entry.cleaned,
          status: "vietnamese_diacritics",
          hadHiddenChars: entry.hadHiddenChars,
          reason: "Cảnh báo dính dấu tiếng Việt (lỗi bộ gõ Telex/VNI).",
        });
        continue;
      }

      if (entry.cleaned.length < MIN_KEY_LENGTH || /\s/.test(entry.cleaned)) {
        warningOrInvalidCount += 1;
        rows.push({
          lineNumber: entry.lineNumber,
          raw: entry.raw,
          cleanedKeyCode: entry.cleaned,
          status: "invalid_format",
          hadHiddenChars: entry.hadHiddenChars,
          reason:
            entry.cleaned.length < MIN_KEY_LENGTH
              ? `Mã quá ngắn (< ${MIN_KEY_LENGTH} ký tự).`
              : "Mã Key chứa khoảng trắng ở giữa không hợp lệ.",
        });
        continue;
      }

      const firstSeenLine = seenFirstLineByCanonical.get(entry.canonical);
      if (firstSeenLine !== undefined) {
        duplicateInBatchCount += 1;
        rows.push({
          lineNumber: entry.lineNumber,
          raw: entry.raw,
          cleanedKeyCode: entry.cleaned,
          status: "duplicate_in_batch",
          hadHiddenChars: entry.hadHiddenChars,
          reason: `Trùng nội bộ với dòng #${firstSeenLine} trong lô vừa dán.`,
        });
        continue;
      }

      seenFirstLineByCanonical.set(entry.canonical, entry.lineNumber);

      if (
        existingInPool.has(entry.canonical) ||
        existingInCustomerKeys.has(entry.canonical) ||
        externalActiveCanonicalCodes?.has(entry.canonical)
      ) {
        duplicateInDbCount += 1;
        rows.push({
          lineNumber: entry.lineNumber,
          raw: entry.raw,
          cleanedKeyCode: entry.cleaned,
          status: "duplicate_in_db",
          hadHiddenChars: entry.hadHiddenChars,
          reason: "Đã tồn tại trong Kho Keys hoặc Key Khách hàng đang hoạt động.",
        });
        continue;
      }

      validCount += 1;
      rows.push({
        lineNumber: entry.lineNumber,
        raw: entry.raw,
        cleanedKeyCode: entry.cleaned,
        status: "valid",
        hadHiddenChars: entry.hadHiddenChars,
        reason: entry.hadHiddenChars
          ? "Hợp lệ (đã tự động khử ký tự tàng hình)."
          : "Hợp lệ — sẵn sàng nhập kho.",
      });
    }

    return KeyPoolPreviewResultSchema.parse({
      totalNonEmptyLines: nonEmptyEntries.length,
      validCount,
      duplicateInBatchCount,
      duplicateInDbCount,
      warningOrInvalidCount,
      rows,
    });
  },

  /**
   * Step 2 of Smart Paste (`Atomic Commit`):
   * Re-validates server-side and commits all valid rows into `cic_license.key_pool` atomically.
   */
  async commitSmartPaste(
    rawInput: unknown,
    actorName: string,
    externalActiveCanonicalCodes?: ReadonlySet<string>,
  ): Promise<KeyPoolCommitResult> {
    const parsed = KeyPoolSmartPasteInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.");
    }

    const preview = await this.previewSmartPaste(parsed.data, externalActiveCanonicalCodes);
    const validRows = preview.rows.filter((r) => r.status === "valid");

    if (validRows.length === 0) {
      throw new Error(
        "Không có mã License Key nào hợp lệ để nhập vào Kho. Vui lòng kiểm tra lại các dòng báo lỗi.",
      );
    }

    const repo = getKeyPoolRepository();
    const productRepo = getProductRepository();
    const product = await productRepo.findById(parsed.data.productId);
    if (!product) {
      throw new Error("Sản phẩm phần mềm được chọn không tồn tại.");
    }

    const created = await repo.createBatch(
      validRows.map((row) => ({
        productId: parsed.data.productId,
        keyCode: row.cleanedKeyCode,
        version: parsed.data.version ?? product.version,
        licenseTypeLabel: parsed.data.licenseTypeLabel ?? null,
        expiredAt: parsed.data.expiredAt ?? null,
        importedBy: actorName,
        note: parsed.data.note ?? null,
      })),
    );

    const enriched: KeyPoolListItem[] = created.map((item) => ({
      item,
      productCode: product.code,
      productName: product.name,
      vendorName: product.vendorName,
      expiryMode: product.expiryMode,
      isMasked: false,
    }));

    return {
      insertedCount: enriched.length,
      skippedCount: preview.totalNonEmptyLines - enriched.length,
      items: enriched,
    };
  },

  async updateOrRetireKeyPoolItem(
    id: string,
    rawInput: unknown,
  ): Promise<KeyPoolListItem> {
    const parsed = UpdateKeyPoolItemSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ.");
    }

    const repo = getKeyPoolRepository();
    const updated =
      parsed.data.action === "retire"
        ? await repo.retire(id, parsed.data.note ?? undefined)
        : await repo.updateNote(id, parsed.data.note);

    const product = await getProductRepository().findById(updated.productId);

    return {
      item: updated,
      productCode: product?.code ?? "UNKNOWN",
      productName: product?.name ?? "Sản phẩm không xác định",
      vendorName: product?.vendorName ?? "—",
      expiryMode: product?.expiryMode ?? "fixed_months",
      isMasked: false,
    };
  },

  async bulkUpdateKeyPoolItems(rawInput: unknown): Promise<{
    updatedCount: number;
    items: KeyPoolListItem[];
  }> {
    const parsed = BulkUpdateKeyPoolSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật hàng loạt không hợp lệ.");
    }

    const productRepo = getProductRepository();
    if (parsed.data.productId !== undefined) {
      const targetProduct = await productRepo.findById(parsed.data.productId);
      if (!targetProduct) {
        throw new Error("Sản phẩm phần mềm được chọn không tồn tại.");
      }
    }

    const updatedItems = await getKeyPoolRepository().bulkUpdateInStock(parsed.data.ids, {
      productId: parsed.data.productId,
      version: parsed.data.version,
      licenseTypeLabel: parsed.data.licenseTypeLabel,
      expiredAt: parsed.data.expiredAt,
      note: parsed.data.note,
    });

    const products = await productRepo.findAll();
    const productMap = new Map(products.map((p) => [p.id, p]));
    const enriched: KeyPoolListItem[] = updatedItems.map((item) => {
      const product = productMap.get(item.productId);
      return {
        item,
        productCode: product?.code ?? "UNKNOWN",
        productName: product?.name ?? "Sản phẩm không xác định",
        vendorName: product?.vendorName ?? "—",
        expiryMode: product?.expiryMode ?? "fixed_months",
        isMasked: false,
      };
    });

    return { updatedCount: enriched.length, items: enriched };
  },

  async bulkRetireKeyPoolItems(rawInput: unknown): Promise<{
    retiredCount: number;
    items: KeyPoolListItem[];
  }> {
    const parsed = BulkRetireKeyPoolSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu hủy hàng loạt không hợp lệ.");
    }

    const retiredItems = await getKeyPoolRepository().bulkRetireInStock(
      parsed.data.ids,
      parsed.data.reason,
    );

    const products = await getProductRepository().findAll();
    const productMap = new Map(products.map((p) => [p.id, p]));
    const enriched: KeyPoolListItem[] = retiredItems.map((item) => {
      const product = productMap.get(item.productId);
      return {
        item,
        productCode: product?.code ?? "UNKNOWN",
        productName: product?.name ?? "Sản phẩm không xác định",
        vendorName: product?.vendorName ?? "—",
        expiryMode: product?.expiryMode ?? "fixed_months",
        isMasked: false,
      };
    });

    return { retiredCount: enriched.length, items: enriched };
  },

  async withdrawFifoForAllocation(
    request: KeyPoolFifoRequest,
    allocateToLicenseKeyId?: string | null,
  ): Promise<KeyPoolItem[]> {
    if (!Number.isInteger(request.quantity) || request.quantity < 1) {
      throw new Error("Số lượng rút Key phải là số nguyên dương.");
    }
    return getKeyPoolRepository().withdrawFifo(request, allocateToLicenseKeyId);
  },

  async returnKeyToPoolByLicenseKeyId(licenseKeyId: string): Promise<KeyPoolItem | null> {
    return getKeyPoolRepository().returnToPoolByLicenseKeyId(licenseKeyId);
  },
};

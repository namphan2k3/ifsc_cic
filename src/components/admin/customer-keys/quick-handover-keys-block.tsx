"use client";

import * as React from "react";
import { AlertTriangle, ClipboardPaste, Layers } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { sanitizeLicenseKey } from "@/lib/erp-seam";
import {
  countMatchingPoolStock,
  isSubscriptionProduct,
} from "@/lib/key-source-policy";
import type { ContractItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";

interface QuickHandoverKeysBlockProps {
  contractMode: "existing" | "new";
  contractItems: ContractItem[];
  products: Product[];
  inStockPool: KeyPoolListItem[];
  licenseTypeOptions: string[];

  selectedContractItemId: string;
  onSelectContractItemId: (itemId: string) => void;
  selectedProductId: string;
  onSelectProductId: (productId: string) => void;
  version: string;
  onVersionChange: (val: string) => void;
  licenseTypeLabel: string;
  onLicenseTypeLabelChange: (val: string) => void;

  sourceMode: "fifo_pool" | "manual_paste";
  onSourceModeChange: (mode: "fifo_pool" | "manual_paste") => void;
  quantity: number;
  onQuantityChange: (qty: number) => void;
  rawText: string;
  onRawTextChange: (text: string) => void;

  issuedAt: string;
  onIssuedAtChange: (val: string) => void;
  expiredAt: string;
  onExpiredAtChange: (val: string) => void;
  adminNote: string;
  onAdminNoteChange: (val: string) => void;
}

export function QuickHandoverKeysBlock({
  contractMode,
  contractItems,
  products,
  inStockPool,
  licenseTypeOptions,
  selectedContractItemId,
  onSelectContractItemId,
  selectedProductId,
  onSelectProductId,
  version,
  onVersionChange,
  licenseTypeLabel,
  onLicenseTypeLabelChange,
  sourceMode,
  onSourceModeChange,
  quantity,
  onQuantityChange,
  rawText,
  onRawTextChange,
  issuedAt,
  onIssuedAtChange,
  expiredAt,
  onExpiredAtChange,
  adminNote,
  onAdminNoteChange,
}: QuickHandoverKeysBlockProps) {
  const selectedContractItem = React.useMemo(
    () => contractItems.find((i) => i.id === selectedContractItemId) ?? null,
    [contractItems, selectedContractItemId],
  );

  const selectedProduct = React.useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  // Live Smart Paste sanitizer preview (client-side instant feedback)
  const pasteStats = React.useMemo(() => {
    if (sourceMode !== "manual_paste") {
      return { valid: 0, duplicate: 0, invalid: 0, cleanedHidden: 0 };
    }
    const seen = new Set<string>();
    let valid = 0;
    let duplicate = 0;
    let invalid = 0;
    let cleanedHidden = 0;
    for (const line of rawText.split(/\r?\n/)) {
      const s = sanitizeLicenseKey(line);
      if (!s.cleaned) continue;
      if (s.hadHiddenChars) cleanedHidden += 1;
      if (s.hasVietnameseDiacritics || s.cleaned.length < 5 || /\s/.test(s.cleaned)) {
        invalid += 1;
      } else if (seen.has(s.canonical)) {
        duplicate += 1;
      } else {
        seen.add(s.canonical);
        valid += 1;
      }
    }
    return { valid, duplicate, invalid, cleanedHidden };
  }, [rawText, sourceMode]);

  const effectiveVersion = version.trim() || selectedContractItem?.version || selectedProduct?.version || "";

  const availableFifoCount = React.useMemo(
    () =>
      countMatchingPoolStock(inStockPool, {
        productId: selectedProductId,
        version: effectiveVersion,
        licenseTypeLabel,
      }),
    [inStockPool, selectedProductId, effectiveVersion, licenseTypeLabel],
  );
  const subscriptionProduct = isSubscriptionProduct(selectedProduct);

  const issueCount = sourceMode === "fifo_pool" ? quantity : pasteStats.valid;
  const isOverIssued =
    contractMode === "existing" &&
    selectedContractItem !== null &&
    selectedContractItem.issuedCount + issueCount > selectedContractItem.quantity;

  const isInsufficientStock =
    sourceMode === "fifo_pool" && selectedProductId !== "" && quantity > availableFifoCount;

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-600">
            2
          </span>
          <span>Sản phẩm &amp; Nguồn cấp Key</span>
        </h3>
        <InfoTooltip content="Rút tự động theo thứ tự nhập kho trước (FIFO) khớp đúng phiên bản & kiểu license, hoặc dán nhanh danh sách mã Key từ Excel/Zalo." />
      </div>

      {/* Product / Contract Item Picker */}
      {contractMode === "existing" && contractItems.length > 0 ? (
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Dòng sản phẩm trên Hợp đồng *
          </label>
          <select
            aria-label="Chọn dòng sản phẩm trên Hợp đồng"
            value={selectedContractItemId}
            onChange={(e) => onSelectContractItemId(e.target.value)}
            className="input-cic"
          >
            {contractItems.map((it) => (
              <option key={it.id} value={it.id}>
                {it.productNameSnapshot}
                {it.version ? ` · v${it.version}` : ""}
                {it.licenseDurationLabel ? ` (${it.licenseDurationLabel})` : ""} — Đã cấp{" "}
                {it.issuedCount}/{it.quantity}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Sản phẩm phần mềm *
          </label>
          <select
            aria-label="Chọn sản phẩm phần mềm"
            value={selectedProductId}
            onChange={(e) => onSelectProductId(e.target.value)}
            className="input-cic"
          >
            <option value="">-- Chọn sản phẩm phần mềm --</option>
            {products
              .filter((p) => p.status === "active")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Phiên bản
          </label>
          <input
            type="text"
            value={version}
            onChange={(e) => onVersionChange(e.target.value)}
            placeholder="VD: 2025, 2026"
            className="input-cic tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Kiểu License
          </label>
          <select
            aria-label="Kiểu License"
            value={licenseTypeLabel}
            onChange={(e) => onLicenseTypeLabelChange(e.target.value)}
            className="input-cic"
          >
            <option value="">Tất cả kiểu trong kho</option>
            {licenseTypeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Source mode toggle */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={sourceMode === "fifo_pool"}
            data-testid="quick-source-fifo-pool"
            onClick={() => onSourceModeChange("fifo_pool")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-semibold transition-colors ${
              sourceMode === "fifo_pool"
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Rút FIFO từ Kho dự trữ</span>
          </button>
          <button
            type="button"
            aria-pressed={sourceMode === "manual_paste"}
            data-testid="quick-source-manual-paste"
            onClick={() => onSourceModeChange("manual_paste")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-semibold transition-colors ${
              sourceMode === "manual_paste"
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Nhập thẳng Key hãng (Theo đơn)</span>
          </button>
        </div>
        {subscriptionProduct && sourceMode === "manual_paste" ? (
          <p
            data-testid="quick-subscription-hint"
            className="text-[11.5px] text-slate-500"
          >
            Gói thuê bao có hạn — ưu tiên nhập thẳng Key hãng theo đơn đặt hàng (Back-to-Back).
          </p>
        ) : null}
      </div>

      {sourceMode === "fifo_pool" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Số lượng Key cần rút *
            </label>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                isInsufficientStock
                  ? "bg-rose-50 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              Tồn kho phù hợp: {availableFifoCount} Key
            </span>
          </div>
          <input
            type="number"
            min={1}
            max={500}
            value={quantity}
            onChange={(e) => onQuantityChange(Math.max(1, Number(e.target.value) || 1))}
            className="input-cic w-full tabular-nums sm:w-40"
          />
          {isInsufficientStock ? (
            <p className="text-[12px] text-rose-600">
              Kho chỉ còn {availableFifoCount} Key khớp điều kiện. Giảm số lượng hoặc chuyển sang &ldquo;Dán Smart Paste&rdquo;.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Danh sách mã License Key (mỗi dòng 1 mã) *
            </label>
            <div className="flex items-center gap-2 text-[11.5px] tabular-nums">
              <span className="font-semibold text-emerald-700">
                Hợp lệ: {pasteStats.valid}
              </span>
              {pasteStats.duplicate > 0 ? (
                <span className="font-semibold text-amber-700">
                  Trùng: {pasteStats.duplicate}
                </span>
              ) : null}
              {pasteStats.invalid > 0 ? (
                <span className="font-semibold text-rose-600">
                  Lỗi: {pasteStats.invalid}
                </span>
              ) : null}
            </div>
          </div>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            placeholder={"Dán trực tiếp từ Excel / Zalo / Email (Ctrl+V)...\nVD: ENJI-2026-PRO-AA11-0001"}
            className="input-cic h-auto min-h-[96px] py-2 tabular-nums"
          />
          {pasteStats.cleanedHidden > 0 ? (
            <p className="text-[11.5px] text-slate-500">
              Đã tự động làm sạch ký tự khoảng trắng ẩn ở {pasteStats.cleanedHidden} dòng.
            </p>
          ) : null}
        </div>
      )}

      {/* Dates */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Ngày bàn giao
          </label>
          <input
            type="date"
            value={issuedAt}
            onChange={(e) => onIssuedAtChange(e.target.value)}
            className="input-cic tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Ngày hết hạn</span>
            <InfoTooltip content="Tự động tính theo gói thời hạn cố định của sản phẩm; để trống nếu là bản quyền vĩnh viễn." />
          </label>
          <input
            type="date"
            value={expiredAt}
            onChange={(e) => onExpiredAtChange(e.target.value)}
            className="input-cic tabular-nums"
          />
        </div>
      </div>

      {/* Over-issuance warning + Admin note */}
      {isOverIssued && selectedContractItem ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" strokeWidth={1.75} />
          <div>
            Số lượng cấp ({selectedContractItem.issuedCount + issueCount}/
            {selectedContractItem.quantity}) vượt mức mua trên dòng Hợp đồng. Vui lòng nhập rõ lý do vào ô Ghi chú nội bộ bên dưới.
          </div>
        </div>
      ) : null}

      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Ghi chú nội bộ {isOverIssued ? "*" : "(tùy chọn)"}
        </label>
        <input
          type="text"
          value={adminNote}
          onChange={(e) => onAdminNoteChange(e.target.value)}
          placeholder={
            isOverIssued
              ? "Bắt buộc nhập lý do cấp vượt số lượng hợp đồng..."
              : "VD: Cấp đợt 1 theo đề nghị của phòng CNTT..."
          }
          className="input-cic"
        />
      </div>
    </section>
  );
}

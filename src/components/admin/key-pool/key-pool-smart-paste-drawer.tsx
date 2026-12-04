"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Loader2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  isSubscriptionProduct,
  pickPreferredPoolProduct,
} from "@/lib/key-source-policy";
import { extractLicenseKeysFromSpreadsheetFile } from "@/lib/spreadsheet-key-extract";
import type { Product } from "@/features/products/schema";
import type {
  KeyPoolListItem,
  KeyPoolPreviewResult,
  KeyPoolPreviewRowStatus,
} from "@/features/key-pool/schema";

interface KeyPoolSmartPasteDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  licenseTypeOptions: string[];
  onCommitted: (insertedItems: KeyPoolListItem[]) => void;
}

const PREVIEW_ROW_STYLE: Record<KeyPoolPreviewRowStatus, string> = {
  valid: "bg-white text-emerald-700",
  duplicate_in_batch: "bg-amber-50/50 text-amber-700",
  duplicate_in_db: "bg-rose-50/50 text-rose-700",
  vietnamese_diacritics: "bg-amber-50/50 text-amber-700",
  invalid_format: "bg-rose-50/50 text-rose-700",
};

export function KeyPoolSmartPasteDrawer({
  open,
  onOpenChange,
  products,
  licenseTypeOptions,
  onCommitted,
}: KeyPoolSmartPasteDrawerProps) {
  const activeProducts = React.useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  const [step, setStep] = React.useState<"input" | "preview">("input");
  const [productId, setProductId] = React.useState("");
  const [version, setVersion] = React.useState("");
  const [licenseTypeLabel, setLicenseTypeLabel] = React.useState("");
  const [expiredAt, setExpiredAt] = React.useState("");
  const [note, setNote] = React.useState("");
  const [rawText, setRawText] = React.useState("");
  const [preview, setPreview] = React.useState<KeyPoolPreviewResult | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setErrorMessage(null);
    try {
      const { keys, rawText: extracted } = await extractLicenseKeysFromSpreadsheetFile(file);
      if (keys.length === 0) {
        setErrorMessage(`Không tìm thấy dòng mã Key nào trong tệp "${file.name}".`);
        return;
      }
      setRawText((prev) => (prev.trim().length > 0 ? `${prev.trimEnd()}\n${extracted}` : extracted));
      toast.success(`Đã đọc ${keys.length} dòng mã Key từ tệp "${file.name}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể đọc tệp Excel/CSV vừa chọn.",
      );
    }
  }

  const selectedProduct = React.useMemo(
    () => activeProducts.find((p) => p.id === productId) ?? null,
    [activeProducts, productId],
  );
  const showSubscriptionWarning = isSubscriptionProduct(selectedProduct);

  React.useEffect(() => {
    if (!open) return;
    setStep("input");
    const firstProduct = pickPreferredPoolProduct(activeProducts);
    setProductId(firstProduct?.id ?? "");
    setVersion(firstProduct?.version ?? "");
    setLicenseTypeLabel(licenseTypeOptions[0] ?? "");
    setExpiredAt("");
    setNote("");
    setRawText("");
    setPreview(null);
    setErrorMessage(null);
  }, [open, activeProducts, licenseTypeOptions]);

  function handleProductChange(nextProductId: string) {
    setProductId(nextProductId);
    const chosen = activeProducts.find((p) => p.id === nextProductId);
    if (chosen) {
      setVersion(chosen.version ?? "");
    }
  }

  function buildPayload() {
    return {
      productId,
      version: version.trim() || null,
      licenseTypeLabel: licenseTypeLabel.trim() || null,
      expiredAt: expiredAt ? `${expiredAt}T00:00:00.000Z` : null,
      note: note.trim() || null,
      rawText,
    };
  }

  async function handlePreview(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/key-pool/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const json = (await res.json()) as { data?: KeyPoolPreviewResult; error?: string };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể kiểm tra danh sách Key.");
        return;
      }
      setPreview(json.data);
      setStep("preview");
    } catch {
      setErrorMessage("Lỗi kết nối khi kiểm tra danh sách Key.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCommit() {
    if (!preview || preview.validCount === 0) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/key-pool/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const json = (await res.json()) as {
        data?: { insertedCount: number; skippedCount: number; items: KeyPoolListItem[] };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể nhập lô Key vào Kho.");
        return;
      }

      onCommitted(json.data.items);
      toast.success(
        json.data.skippedCount > 0
          ? `Đã nhập ${json.data.insertedCount} Key hợp lệ vào Kho (bỏ qua ${json.data.skippedCount} dòng lỗi/trùng).`
          : `Đã nhập ${json.data.insertedCount} Key vào Kho thành công.`,
      );
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi lưu lô Key vào Kho.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={
        step === "input"
          ? "Dán lô Key vào Kho (Bước 1/2)"
          : "Kiểm tra trước khi nhập Kho (Bước 2/2)"
      }
      footer={
        step === "input" ? (
          <>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              form="smart-paste-preview-form"
              className="btn-primary-cic inline-flex items-center gap-1.5"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
              ) : (
                <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>Kiểm tra &amp; Xem trước</span>
            </button>
          </>
        ) : (
          <div className="flex w-full items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setStep("input");
                setErrorMessage(null);
              }}
              className="btn-secondary-cic inline-flex items-center gap-1.5"
              disabled={submitting}
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Quay lại chỉnh sửa</span>
            </button>
            <button
              type="button"
              onClick={handleCommit}
              className="btn-primary-cic inline-flex items-center gap-1.5"
              disabled={submitting || !preview || preview.validCount === 0}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>Nhập {preview?.validCount ?? 0} Key hợp lệ vào Kho</span>
            </button>
          </div>
        )
      }
    >
      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {step === "input" ? (
        <form id="smart-paste-preview-form" onSubmit={handlePreview} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="kp-product"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Sản phẩm phần mềm *
              </label>
              <select
                id="kp-product"
                required
                value={productId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="input-cic"
              >
                <option value="">-- Chọn sản phẩm --</option>
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              {showSubscriptionWarning ? (
                <div
                  data-testid="key-pool-subscription-warning"
                  className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800"
                >
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                    strokeWidth={1.75}
                  />
                  <span>
                    <strong>Gói thuê bao có hạn cố định:</strong> Nên nhập thẳng vào Hợp
                    đồng theo đơn đặt hãng (Back-to-Back) để tránh trôi hạn nằm kho. Chỉ
                    lưu Kho dự trữ nếu đây là mã Voucher / Redeem chưa kích hoạt.
                  </span>
                </div>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="kp-version"
                className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                <span>Phiên bản</span>
                <InfoTooltip content="Dùng để đối khớp chính xác khi rút FIFO theo phiên bản trên Hợp đồng." />
              </label>
              <input
                id="kp-version"
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="VD: 2025, 2026"
                className="input-cic"
              />
            </div>

            <div>
              <label
                htmlFor="kp-license-type"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Kiểu bản quyền
              </label>
              <select
                id="kp-license-type"
                value={licenseTypeLabel}
                onChange={(e) => setLicenseTypeLabel(e.target.value)}
                className="input-cic"
              >
                <option value="">-- Không chỉ định --</option>
                {licenseTypeOptions.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="kp-expired-at"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Hạn dự trữ (tùy chọn)
              </label>
              <input
                id="kp-expired-at"
                type="date"
                value={expiredAt}
                onChange={(e) => setExpiredAt(e.target.value)}
                className="input-cic tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="kp-note"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Ghi chú lô nhập
              </label>
              <input
                id="kp-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Lô nhập kho đợt 2"
                className="input-cic"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="kp-raw-text"
                className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                <span>Danh sách mã License Key (mỗi dòng 1 mã) *</span>
                <InfoTooltip content="Copy trực tiếp từ Excel, Zalo, PDF rồi dán (Ctrl+V) hoặc chọn tệp .xlsx / .csv. Hệ thống tự khử ký tự tàng hình, bỏ dòng trống và phát hiện trùng cả trong lô lẫn trong Kho." />
              </label>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.csv,.tsv,.txt"
                  onChange={(e) => void handleFileSelected(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="key-pool-upload-file-btn"
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
                  <span>Chọn file .xlsx / .csv</span>
                </button>
              </div>
            </div>
            <textarea
              id="kp-raw-text"
              required
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"ENJI-2026-PRO-XXXX-0001\nENJI-2026-PRO-XXXX-0002"}
              className="input-cic min-h-[200px] py-2.5 tabular-nums leading-relaxed"
            />
          </div>
        </form>
      ) : preview ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
              <div className="text-lg font-bold text-emerald-700 tabular-nums">
                {preview.validCount}
              </div>
              <div className="text-[11px] font-medium text-emerald-700">Hợp lệ</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
              <div className="text-lg font-bold text-amber-700 tabular-nums">
                {preview.duplicateInBatchCount}
              </div>
              <div className="text-[11px] font-medium text-amber-700">Trùng nội bộ</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
              <div className="text-lg font-bold text-rose-700 tabular-nums">
                {preview.duplicateInDbCount}
              </div>
              <div className="text-[11px] font-medium text-rose-700">Trùng trong Kho</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="text-lg font-bold text-slate-700 tabular-nums">
                {preview.warningOrInvalidCount}
              </div>
              <div className="text-[11px] font-medium text-slate-600">Sai định dạng</div>
            </div>
          </div>

          {preview.validCount === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Không có dòng nào hợp lệ để nhập kho. Bấm Quay lại chỉnh sửa danh sách.</span>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-[12px] tabular-nums">
              <thead className="cic-grid-head">
                <tr>
                  <th className="cic-grid-th w-14">Dòng</th>
                  <th className="cic-grid-th">Mã sau chuẩn hóa</th>
                  <th className="cic-grid-th">Kết quả kiểm tra</th>
                </tr>
              </thead>
              <tbody className="cic-grid-body">
                {preview.rows.map((row) => (
                  <tr key={`${row.lineNumber}-${row.cleanedKeyCode}`} className={PREVIEW_ROW_STYLE[row.status]}>
                    <td className="cic-grid-cell text-slate-400">#{row.lineNumber}</td>
                    <td className="cic-grid-cell font-semibold text-slate-900">
                      {row.cleanedKeyCode}
                    </td>
                    <td className="cic-grid-cell font-medium">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </SlideOverPanel>
  );
}

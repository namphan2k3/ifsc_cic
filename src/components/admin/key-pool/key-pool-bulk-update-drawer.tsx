"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { isSubscriptionProduct } from "@/lib/key-source-policy";
import type { Product } from "@/features/products/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";

interface KeyPoolBulkUpdateDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedIds: string[];
  products: Product[];
  licenseTypeOptions: string[];
  onUpdated: (updatedItems: KeyPoolListItem[]) => void;
}

export function KeyPoolBulkUpdateDrawer({
  open,
  onOpenChange,
  selectedIds,
  products,
  licenseTypeOptions,
  onUpdated,
}: KeyPoolBulkUpdateDrawerProps) {
  const activeProducts = React.useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  const [applyProduct, setApplyProduct] = React.useState(false);
  const [productId, setProductId] = React.useState("");
  const [applyVersion, setApplyVersion] = React.useState(false);
  const [version, setVersion] = React.useState("");
  const [applyLicenseType, setApplyLicenseType] = React.useState(false);
  const [licenseTypeLabel, setLicenseTypeLabel] = React.useState("");
  const [applyExpiredAt, setApplyExpiredAt] = React.useState(false);
  const [expiredAt, setExpiredAt] = React.useState("");
  const [applyNote, setApplyNote] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setApplyProduct(false);
    setProductId(activeProducts[0]?.id ?? "");
    setApplyVersion(false);
    setVersion("");
    setApplyLicenseType(false);
    setLicenseTypeLabel(licenseTypeOptions[0] ?? "");
    setApplyExpiredAt(false);
    setExpiredAt("");
    setApplyNote(false);
    setNote("");
    setErrorMessage(null);
  }, [open, activeProducts, licenseTypeOptions]);

  const selectedProduct = React.useMemo(
    () => activeProducts.find((p) => p.id === productId) ?? null,
    [activeProducts, productId],
  );
  const showSubscriptionWarning = applyProduct && isSubscriptionProduct(selectedProduct);
  const hasAnyField =
    applyProduct || applyVersion || applyLicenseType || applyExpiredAt || applyNote;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (!hasAnyField) {
      setErrorMessage("Vui lòng đánh dấu ít nhất 1 thông tin cần cập nhật.");
      return;
    }

    const payload: Record<string, unknown> = { ids: selectedIds };
    if (applyProduct) payload.productId = productId;
    if (applyVersion) payload.version = version.trim() || null;
    if (applyLicenseType) payload.licenseTypeLabel = licenseTypeLabel.trim() || null;
    if (applyExpiredAt) payload.expiredAt = expiredAt ? `${expiredAt}T00:00:00.000Z` : null;
    if (applyNote) payload.note = note.trim() || null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/key-pool/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: { updatedCount: number; items: KeyPoolListItem[] };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể cập nhật hàng loạt bản ghi Kho Key.");
        return;
      }

      onUpdated(json.data.items);
      toast.success(`Đã cập nhật thành công ${json.data.updatedCount} Key trong kho.`);
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi cập nhật hàng loạt Kho Key.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={`Sửa hàng loạt (${selectedIds.length} Key)`}
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
            className="btn-secondary-cic"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="key-pool-bulk-update-form"
            disabled={submitting || !hasAnyField}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Áp dụng cho {selectedIds.length} Key</span>
          </button>
        </>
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

      <form id="key-pool-bulk-update-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
            <input
              type="checkbox"
              checked={applyProduct}
              onChange={(e) => setApplyProduct(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đổi Sản phẩm phần mềm (SKU)</span>
          </label>
          {applyProduct ? (
            <div className="mt-2.5">
              <select
                aria-label="Chọn sản phẩm mới"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                required
                className="input-cic"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              {showSubscriptionWarning ? (
                <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" strokeWidth={1.75} />
                  <span>Gói thuê bao có hạn cố định nên cấp theo đơn đặt hãng để tránh trôi hạn nằm kho.</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
            <input
              type="checkbox"
              checked={applyVersion}
              onChange={(e) => setApplyVersion(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đổi Phiên bản (Version)</span>
          </label>
          {applyVersion ? (
            <input
              type="text"
              aria-label="Phiên bản mới"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="VD: 2027 (để trống để xóa)"
              maxLength={80}
              className="input-cic mt-2.5"
            />
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
            <input
              type="checkbox"
              checked={applyLicenseType}
              onChange={(e) => setApplyLicenseType(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đổi Kiểu bản quyền (License Type)</span>
          </label>
          {applyLicenseType ? (
            <select
              aria-label="Kiểu bản quyền mới"
              value={licenseTypeLabel}
              onChange={(e) => setLicenseTypeLabel(e.target.value)}
              className="input-cic mt-2.5"
            >
              <option value="">-- Không chỉ định --</option>
              {licenseTypeOptions.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
            <input
              type="checkbox"
              checked={applyExpiredAt}
              onChange={(e) => setApplyExpiredAt(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đổi Hạn dự trữ</span>
          </label>
          {applyExpiredAt ? (
            <input
              type="date"
              aria-label="Hạn dự trữ mới"
              value={expiredAt}
              onChange={(e) => setExpiredAt(e.target.value)}
              className="input-cic mt-2.5 tabular-nums"
            />
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
            <input
              type="checkbox"
              checked={applyNote}
              onChange={(e) => setApplyNote(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đổi Ghi chú lô nhập</span>
          </label>
          {applyNote ? (
            <input
              type="text"
              aria-label="Ghi chú mới"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Lô enjiCAD 2027 đợt 2 (để trống để xóa)"
              maxLength={500}
              className="input-cic mt-2.5"
            />
          ) : null}
        </div>
      </form>
    </SlideOverPanel>
  );
}

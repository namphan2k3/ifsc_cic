"use client";

import * as React from "react";
import { Download, Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  FormSectionCard,
  FieldGroup,
  FilledInput,
  FilledSelect,
  FilledTextarea,
} from "@/components/ui/filled-input";
import {
  EXPIRY_MODE_LABELS,
  LICENSE_MODEL_LABELS,
  type ExpiryMode,
  type LicenseModel,
  type Product,
  type ProductStatus,
} from "@/features/products/schema";
import type { CatalogItem } from "@/features/catalogs/schema";

interface ProductDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingProduct: Product | null;
  vendors: CatalogItem[];
  categories: CatalogItem[];
  deliveryMethods: CatalogItem[];
  durationPresets: CatalogItem[];
  onSaved: (product: Product, isNew: boolean) => void;
}

export function ProductDrawer({
  open,
  onOpenChange,
  editingProduct,
  vendors,
  categories,
  deliveryMethods,
  durationPresets,
  onSaved,
}: ProductDrawerProps) {
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [vendorName, setVendorName] = React.useState("");
  const [categoryName, setCategoryName] = React.useState("");
  const [version, setVersion] = React.useState("");
  const [licenseModel, setLicenseModel] = React.useState<LicenseModel>("standalone");
  const [deliveryMethod, setDeliveryMethod] = React.useState("");
  const [expiryMode, setExpiryMode] = React.useState<ExpiryMode>("fixed_months");
  const [defaultDurationMonths, setDefaultDurationMonths] = React.useState("12");
  const [unitLabel, setUnitLabel] = React.useState("Bộ");
  const [status, setStatus] = React.useState<ProductStatus>("active");
  const [installerUrl, setInstallerUrl] = React.useState("");
  const [guideUrl, setGuideUrl] = React.useState("");
  const [deactivationNote, setDeactivationNote] = React.useState("");
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const activeVendors = React.useMemo(() => vendors.filter((v) => v.isActive), [vendors]);
  const activeCategories = React.useMemo(
    () => categories.filter((c) => c.isActive),
    [categories],
  );
  const activeDeliveries = React.useMemo(
    () => deliveryMethods.filter((d) => d.isActive),
    [deliveryMethods],
  );
  const monthPresets = React.useMemo(
    () =>
      durationPresets
        .filter((d) => d.isActive && typeof d.metaJson.months === "number")
        .map((d) => d.metaJson.months as number),
    [durationPresets],
  );

  React.useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setCode(editingProduct.code);
      setName(editingProduct.name);
      setVendorName(editingProduct.vendorName);
      setCategoryName(editingProduct.categoryName ?? "");
      setVersion(editingProduct.version ?? "");
      setLicenseModel(editingProduct.licenseModel);
      setDeliveryMethod(editingProduct.deliveryMethod ?? "");
      setExpiryMode(editingProduct.expiryMode);
      setDefaultDurationMonths(
        editingProduct.defaultDurationMonths
          ? String(editingProduct.defaultDurationMonths)
          : "",
      );
      setUnitLabel(editingProduct.unitLabel);
      setStatus(editingProduct.status);
      setInstallerUrl(editingProduct.installerUrl ?? "");
      setGuideUrl(editingProduct.guideUrl ?? "");
      setDeactivationNote(editingProduct.deactivationNote ?? "");
      setNote(editingProduct.note ?? "");
    } else {
      setCode("");
      setName("");
      setVendorName(activeVendors[0]?.name ?? "");
      setCategoryName(activeCategories[0]?.name ?? "");
      setVersion("");
      setLicenseModel("standalone");
      setDeliveryMethod(activeDeliveries[0]?.name ?? "");
      setExpiryMode("fixed_months");
      setDefaultDurationMonths("12");
      setUnitLabel("Bộ");
      setStatus("active");
      setInstallerUrl("");
      setGuideUrl("");
      setDeactivationNote("");
      setNote("");
    }
  }, [open, editingProduct, activeVendors, activeCategories, activeDeliveries]);

  const hasHiddenVendor =
    Boolean(vendorName) && !activeVendors.some((v) => v.name === vendorName);
  const hasHiddenCategory =
    Boolean(categoryName) && !activeCategories.some((c) => c.name === categoryName);
  const hasHiddenDelivery =
    Boolean(deliveryMethod) && !activeDeliveries.some((d) => d.name === deliveryMethod);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const parsedMonths =
        expiryMode === "perpetual" || defaultDurationMonths.trim() === ""
          ? null
          : Number.parseInt(defaultDurationMonths, 10);

      const payload = {
        code: code.trim(),
        name: name.trim(),
        vendorName: vendorName.trim(),
        categoryName: categoryName.trim() || null,
        version: version.trim() || null,
        licenseModel,
        deliveryMethod: deliveryMethod.trim() || null,
        expiryMode,
        defaultDurationMonths: Number.isNaN(parsedMonths) ? null : parsedMonths,
        unitLabel: unitLabel.trim() || "Bộ",
        status,
        installerUrl: installerUrl.trim() || null,
        guideUrl: guideUrl.trim() || null,
        deactivationNote: deactivationNote.trim() || null,
        note: note.trim() || null,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: editingProduct ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { data?: Product; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu sản phẩm phần mềm.");
        return;
      }

      toast.success(
        editingProduct
          ? `Đã cập nhật "${json.data.name}".`
          : `Đã thêm sản phẩm "${json.data.name}".`,
      );
      onSaved(json.data, !editingProduct);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu sản phẩm.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={editingProduct ? "Cập nhật Sản phẩm Phần mềm" : "Thêm Sản phẩm Phần mềm"}
      footer={
        <>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="product-item-form"
            disabled={submitting}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{submitting ? "Đang lưu..." : "Lưu sản phẩm"}</span>
          </button>
        </>
      }
    >
      <form id="product-item-form" onSubmit={handleSubmit} className="space-y-4">
        <FormSectionCard title="1. Thông tin cơ bản & Cơ chế kiểm tra hạn">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup
              label="Mã sản phẩm (SKU)"
              required
              tooltip="Tự động viết HOA, không khoảng trắng và duy nhất toàn hệ thống."
            >
              <FilledInput
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: GCAD-2025-PRO"
                required
                className="uppercase tabular-nums"
              />
            </FieldGroup>

            <FieldGroup label="Hãng phần mềm" required>
              <FilledSelect
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                required
              >
                <option value="">— Chọn hãng —</option>
                {hasHiddenVendor ? (
                  <option value={vendorName}>{vendorName} (đã ẩn)</option>
                ) : null}
                {activeVendors.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>
          </div>

          <FieldGroup label="Tên phần mềm đầy đủ" required>
            <FilledInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Phần mềm kỹ thuật chuyên ngành 2026"
              required
            />
          </FieldGroup>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <FieldGroup label="Loại phần mềm">
              <FilledSelect
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              >
                <option value="">— Chọn loại —</option>
                {hasHiddenCategory ? (
                  <option value={categoryName}>{categoryName} (đã ẩn)</option>
                ) : null}
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>

            <FieldGroup label="Phiên bản">
              <FilledInput
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="VD: 2025"
                className="tabular-nums"
              />
            </FieldGroup>

            <FieldGroup label="Đơn vị tính">
              <FilledInput
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="Bộ"
              />
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup label="Kiểu License">
              <FilledSelect
                value={licenseModel}
                onChange={(e) => setLicenseModel(e.target.value as LicenseModel)}
              >
                {(Object.keys(LICENSE_MODEL_LABELS) as LicenseModel[]).map((key) => (
                  <option key={key} value={key}>
                    {LICENSE_MODEL_LABELS[key]}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>

            <FieldGroup label="Hình thức chuyển giao">
              <FilledSelect
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value)}
              >
                <option value="">— Chọn hình thức —</option>
                {hasHiddenDelivery ? (
                  <option value={deliveryMethod}>{deliveryMethod} (đã ẩn)</option>
                ) : null}
                {activeDeliveries.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup
              label="Cơ chế theo dõi hạn"
              required
              tooltip="Theo gói hợp đồng (mặc định): chốt hạn ngay = Ngày bàn giao + số tháng; Vĩnh viễn: bản quyền mua đứt không giới hạn thời gian; OpenAPI Hãng (tùy chọn): chỉ dùng khi đối tác có API kiểm tra trạng thái."
            >
              <FilledSelect
                value={expiryMode}
                onChange={(e) => setExpiryMode(e.target.value as ExpiryMode)}
              >
                {(Object.keys(EXPIRY_MODE_LABELS) as ExpiryMode[]).map((key) => (
                  <option key={key} value={key}>
                    {EXPIRY_MODE_LABELS[key]}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>

            {expiryMode !== "perpetual" ? (
              <FieldGroup
                label="Số tháng mặc định"
                required={expiryMode === "fixed_months"}
                tooltip="Bắt buộc khi chọn cơ chế Tự tính theo số tháng."
              >
                <FilledInput
                  type="number"
                  min={1}
                  max={120}
                  value={defaultDurationMonths}
                  onChange={(e) => setDefaultDurationMonths(e.target.value)}
                  required={expiryMode === "fixed_months"}
                  placeholder="VD: 12"
                  className="tabular-nums"
                />
                {monthPresets.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {monthPresets.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDefaultDurationMonths(String(m))}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:border-brand-300 hover:text-brand-600 tabular-nums"
                      >
                        {m} tháng
                      </button>
                    ))}
                  </div>
                ) : null}
              </FieldGroup>
            ) : (
              <FieldGroup label="Trạng thái sản phẩm">
                <FilledSelect
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                >
                  <option value="active">Đang kinh doanh</option>
                  <option value="inactive">Tạm ngưng</option>
                </FilledSelect>
              </FieldGroup>
            )}
          </div>

          {expiryMode !== "perpetual" ? (
            <FieldGroup label="Trạng thái sản phẩm">
              <FilledSelect
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
              >
                <option value="active">Đang kinh doanh</option>
                <option value="inactive">Tạm ngưng</option>
              </FilledSelect>
            </FieldGroup>
          ) : null}
        </FormSectionCard>

        <FormSectionCard title="2. Download & Setup Hub (Hiển thị trên Cổng Khách hàng)">
          <div className="flex items-center gap-1.5 text-xs font-medium text-brand-700">
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Mọi đường dẫn tải về bắt buộc dùng giao thức https://</span>
          </div>

          <FieldGroup
            label="Link tải bộ cài chính hãng"
            tooltip="Hiển thị trực tiếp trên Cổng Khách hàng và trang Tự khai báo máy (/checkin)."
          >
            <FilledInput
              type="url"
              value={installerUrl}
              onChange={(e) => setInstallerUrl(e.target.value)}
              placeholder="https://downloads.cic.com.vn/..."
            />
          </FieldGroup>

          <FieldGroup label="Link tài liệu hướng dẫn kích hoạt">
            <FilledInput
              type="url"
              value={guideUrl}
              onChange={(e) => setGuideUrl(e.target.value)}
              placeholder="https://docs.cic.com.vn/..."
            />
          </FieldGroup>

          <FieldGroup
            label="Lưu ý hủy kích hoạt khi đổi máy"
            tooltip="Hiện cảnh báo khi khách tạo yêu cầu đổi máy để tránh mất bản quyền trước khi cài lại Windows."
          >
            <FilledTextarea
              rows={2}
              value={deactivationNote}
              onChange={(e) => setDeactivationNote(e.target.value)}
              placeholder="VD: Mở License Manager -> Return License trước khi cài lại máy..."
            />
          </FieldGroup>

          <FieldGroup label="Ghi chú nội bộ CIC">
            <FilledTextarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú dành riêng cho nhân sự vận hành CIC..."
            />
          </FieldGroup>
        </FormSectionCard>
      </form>
    </SlideOverPanel>
  );
}

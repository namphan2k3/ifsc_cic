"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  FormSectionCard,
  FieldGroup,
  FilledInput,
  FilledTextarea,
} from "@/components/ui/filled-input";
import {
  CATALOG_TYPE_LABELS,
  type CatalogItem,
  type CatalogType,
} from "@/features/catalogs/schema";

interface CatalogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalogType: CatalogType;
  editingItem: CatalogItem | null;
  onSaved: (item: CatalogItem, isNew: boolean) => void;
}

export function CatalogDrawer({
  open,
  onOpenChange,
  catalogType,
  editingItem,
  onSaved,
}: CatalogDrawerProps) {
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [months, setMonths] = React.useState("");
  const [note, setNote] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setCode(editingItem.code);
      setName(editingItem.name);
      setSortOrder(String(editingItem.sortOrder));
      setMonths(
        typeof editingItem.metaJson.months === "number"
          ? String(editingItem.metaJson.months)
          : "",
      );
      setNote(typeof editingItem.metaJson.note === "string" ? editingItem.metaJson.note : "");
      setIsActive(editingItem.isActive);
    } else {
      setCode("");
      setName("");
      setSortOrder("0");
      setMonths("");
      setNote("");
      setIsActive(true);
    }
  }, [open, editingItem]);

  const activeType = editingItem?.catalogType ?? catalogType;
  const typeLabel = CATALOG_TYPE_LABELS[activeType];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);

    try {
      const parsedSort = Number.parseInt(sortOrder, 10);
      const parsedMonths =
        activeType === "duration_preset" && months.trim().length > 0
          ? Number.parseInt(months, 10)
          : null;

      const metaJson: { note?: string; months?: number | null } = {};
      if (note.trim().length > 0) metaJson.note = note.trim();
      if (activeType === "duration_preset") metaJson.months = parsedMonths;

      const payload = editingItem
        ? {
            code: code.trim(),
            name: name.trim(),
            sortOrder: Number.isNaN(parsedSort) ? 0 : parsedSort,
            metaJson,
            isActive,
          }
        : {
            catalogType: activeType,
            code: code.trim(),
            name: name.trim(),
            sortOrder: Number.isNaN(parsedSort) ? 0 : parsedSort,
            metaJson,
            isActive,
          };

      const url = editingItem
        ? `/api/admin/catalogs/${editingItem.id}`
        : "/api/admin/catalogs";
      const res = await fetch(url, {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { data?: CatalogItem; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu mục danh mục.");
        return;
      }

      toast.success(
        editingItem
          ? `Đã cập nhật "${json.data.name}".`
          : `Đã thêm "${json.data.name}" vào ${typeLabel}.`,
      );
      onSaved(json.data, !editingItem);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu danh mục.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={editingItem ? `Cập nhật ${typeLabel}` : `Thêm ${typeLabel}`}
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
            form="catalog-item-form"
            disabled={submitting}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{submitting ? "Đang lưu..." : "Lưu danh mục"}</span>
          </button>
        </>
      }
    >
      <form id="catalog-item-form" onSubmit={handleSubmit} className="space-y-4">
        <FormSectionCard title={`Thông tin ${typeLabel}`}>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup
              label="Mã danh mục"
              required
              tooltip="Chỉ gồm chữ không dấu, số, gạch dưới hoặc gạch ngang (tự động viết HOA). Không trùng trong cùng nhóm."
            >
              <FilledInput
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: VENDOR_CODE"
                required
                className="uppercase tabular-nums"
              />
            </FieldGroup>

            <FieldGroup
              label="Thứ tự hiển thị"
              tooltip="Số nhỏ hiển thị lên trên trong danh sách chọn."
            >
              <FilledInput
                type="number"
                min={0}
                max={9999}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="tabular-nums"
              />
            </FieldGroup>
          </div>

          <FieldGroup label="Tên hiển thị" required>
            <FilledInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Tên hãng / Nhà cung cấp phần mềm"
              required
            />
          </FieldGroup>

          {activeType === "duration_preset" ? (
            <FieldGroup
              label="Số tháng tương ứng"
              tooltip="Để trống nếu là gói Vĩnh viễn (Perpetual)."
            >
              <FilledInput
                type="number"
                min={1}
                max={120}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                placeholder="VD: 12, 24, 36 (để trống = Vĩnh viễn)"
                className="tabular-nums"
              />
            </FieldGroup>
          ) : null}

          <FieldGroup label="Ghi chú nghiệp vụ">
            <FilledTextarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mô tả ngắn phục vụ nhân viên vận hành..."
            />
          </FieldGroup>

          <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Đang hoạt động (hiển thị trong danh sách chọn)</span>
          </label>
        </FormSectionCard>
      </form>
    </SlideOverPanel>
  );
}

"use client";

import * as React from "react";
import { AlertTriangle, Plus, Save, Trash2 } from "lucide-react";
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
  CONTRACT_STATUS_LABELS,
  type ContractListItem,
  type ContractStatus,
} from "@/features/contracts/schema";
import type { Customer } from "@/features/customers/schema";
import type { Product } from "@/features/products/schema";

interface DraftItemRow {
  localKey: string;
  id?: string;
  productId: string;
  productNameSnapshot: string;
  vendorSupplier: string;
  deliveryMethod: string;
  version: string;
  licenseDurationLabel: string;
  warrantyInfo: string;
  quantity: string;
  issuedCount: number;
}

interface ContractDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: ContractListItem | null;
  customers: Customer[];
  products: Product[];
  onSaved: (item: ContractListItem, isNew: boolean) => void;
}

function buildItemFromProduct(product: Product | undefined, key: string): DraftItemRow {
  const durationLabel =
    product?.expiryMode === "perpetual"
      ? "Vĩnh viễn"
      : product?.defaultDurationMonths
        ? `${product.defaultDurationMonths} tháng`
        : "Theo kỳ hãng";
  return {
    localKey: key,
    productId: product?.id ?? "",
    productNameSnapshot: product?.name ?? "",
    vendorSupplier: product?.vendorName ?? "",
    deliveryMethod: product?.deliveryMethod ?? "",
    version: product?.version ?? "",
    licenseDurationLabel: durationLabel,
    warrantyInfo: "Hỗ trợ kỹ thuật 12 tháng",
    quantity: "1",
    issuedCount: 0,
  };
}

export function ContractDrawer({
  open,
  onOpenChange,
  editingItem,
  customers,
  products,
  onSaved,
}: ContractDrawerProps) {
  const [contractCode, setContractCode] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [signedDate, setSignedDate] = React.useState("");
  const [contractStatus, setContractStatus] = React.useState<ContractStatus>("active");
  const [leadUnit, setLeadUnit] = React.useState("");
  const [saleOwnerName, setSaleOwnerName] = React.useState("");
  const [saleOwnerEmail, setSaleOwnerEmail] = React.useState("");
  const [note, setNote] = React.useState("");
  const [rows, setRows] = React.useState<DraftItemRow[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  const activeProducts = React.useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  React.useEffect(() => {
    if (!open) return;
    if (editingItem) {
      const c = editingItem.contract;
      setContractCode(c.contractCode);
      setCustomerId(c.customerId);
      setSignedDate(c.signedDate ?? "");
      setContractStatus(c.contractStatus);
      setLeadUnit(c.leadUnit ?? "");
      setSaleOwnerName(c.saleOwnerName ?? "");
      setSaleOwnerEmail(c.saleOwnerEmail ?? "");
      setNote(c.note ?? "");
      setRows(
        c.items.map((it) => ({
          localKey: it.id,
          id: it.id,
          productId: it.productId ?? "",
          productNameSnapshot: it.productNameSnapshot,
          vendorSupplier: it.vendorSupplier ?? "",
          deliveryMethod: it.deliveryMethod ?? "",
          version: it.version ?? "",
          licenseDurationLabel: it.licenseDurationLabel ?? "",
          warrantyInfo: it.warrantyInfo ?? "",
          quantity: String(it.quantity),
          issuedCount: it.issuedCount,
        })),
      );
    } else {
      const defaultCustomer = customers[0];
      setContractCode("");
      setCustomerId(defaultCustomer?.id ?? "");
      setSignedDate(new Date().toISOString().slice(0, 10));
      setContractStatus("active");
      setLeadUnit(defaultCustomer?.leadUnit ?? "");
      setSaleOwnerName(defaultCustomer?.saleOwnerName ?? "");
      setSaleOwnerEmail(defaultCustomer?.saleOwnerEmail ?? "");
      setNote("");
      setRows([buildItemFromProduct(activeProducts[0], `row-${Date.now()}`)]);
    }
  }, [open, editingItem, customers, activeProducts]);

  const customerLocked = Boolean(
    editingItem &&
      (editingItem.totalIssued > 0 || editingItem.contract.docsCount > 0),
  );

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    const chosen = customers.find((c) => c.id === nextCustomerId);
    if (chosen) {
      setLeadUnit(chosen.leadUnit ?? "");
      setSaleOwnerName(chosen.saleOwnerName ?? "");
      setSaleOwnerEmail(chosen.saleOwnerEmail ?? "");
    }
  }

  function handleProductChange(localKey: string, nextProductId: string) {
    const prod = products.find((p) => p.id === nextProductId);
    setRows((prev) =>
      prev.map((row) => {
        if (row.localKey !== localKey) return row;
        const fresh = buildItemFromProduct(prod, row.localKey);
        return {
          ...fresh,
          id: row.id,
          quantity: row.quantity,
          issuedCount: row.issuedCount,
        };
      }),
    );
  }

  function updateRowField<K extends keyof DraftItemRow>(
    localKey: string,
    field: K,
    value: DraftItemRow[K],
  ) {
    setRows((prev) =>
      prev.map((row) => (row.localKey === localKey ? { ...row, [field]: value } : row)),
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (rows.length === 0) {
      toast.error("Hợp đồng bắt buộc có ít nhất 01 dòng sản phẩm.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        contractCode: contractCode.trim(),
        customerId,
        signedDate: signedDate.trim() || null,
        contractStatus,
        leadUnit: leadUnit.trim() || null,
        saleOwnerName: saleOwnerName.trim() || null,
        saleOwnerEmail: saleOwnerEmail.trim() || null,
        note: note.trim() || null,
        items: rows.map((r) => ({
          id: r.id,
          productId: r.productId || null,
          productNameSnapshot: r.productNameSnapshot.trim(),
          vendorSupplier: r.vendorSupplier.trim() || null,
          deliveryMethod: r.deliveryMethod.trim() || null,
          version: r.version.trim() || null,
          licenseDurationLabel: r.licenseDurationLabel.trim() || null,
          warrantyInfo: r.warrantyInfo.trim() || null,
          quantity: Number.parseInt(r.quantity, 10) || 0,
        })),
      };

      const url = editingItem
        ? `/api/admin/contracts/${editingItem.contract.id}`
        : "/api/admin/contracts";
      const res = await fetch(url, {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: ContractListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu hợp đồng.");
        return;
      }

      toast.success(
        editingItem
          ? `Đã cập nhật hợp đồng "${json.data.contract.contractCode}".`
          : `Đã tạo hợp đồng "${json.data.contract.contractCode}".`,
      );
      onSaved(json.data, !editingItem);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu hợp đồng.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={editingItem ? "Cập nhật Hợp đồng / Đợt cấp" : "Tạo Hợp đồng / Đợt cấp Key"}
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
            form="contract-item-form"
            disabled={submitting}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{submitting ? "Đang lưu..." : "Lưu hợp đồng"}</span>
          </button>
        </>
      }
    >
      <form id="contract-item-form" onSubmit={handleSubmit} className="space-y-4">
        <FormSectionCard title="1. Thông tin Hợp đồng & Sale phụ trách">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup
              label="Số Hợp đồng / Đợt cấp"
              required
              tooltip="Duy nhất toàn hệ thống, tự động chuẩn hóa viết HOA."
            >
              <FilledInput
                value={contractCode}
                onChange={(e) => setContractCode(e.target.value)}
                placeholder="VD: HĐ-2026/108-CIC-PM"
                required
                className="uppercase tabular-nums"
              />
            </FieldGroup>

            <FieldGroup label="Ngày ký hợp đồng">
              <FilledInput
                type="date"
                value={signedDate}
                onChange={(e) => setSignedDate(e.target.value)}
                className="tabular-nums"
              />
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FieldGroup
                label="Đơn vị khách hàng thụ hưởng"
                required
                tooltip={
                  customerLocked
                    ? "Đã khóa đổi khách hàng vì hợp đồng đã phát sinh Key hoặc Biên bản bàn giao."
                    : "Khi chọn khách hàng sẽ tự điền sẵn thông tin Sale phụ trách."
                }
              >
                <FilledSelect
                  value={customerId}
                  disabled={customerLocked}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  required
                >
                  <option value="">— Chọn đơn vị khách hàng —</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} ({c.taxCode})
                    </option>
                  ))}
                </FilledSelect>
              </FieldGroup>
            </div>

            <FieldGroup label="Trạng thái HĐ">
              <FilledSelect
                value={contractStatus}
                onChange={(e) => setContractStatus(e.target.value as ContractStatus)}
              >
                {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {CONTRACT_STATUS_LABELS[k]}
                  </option>
                ))}
              </FilledSelect>
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <FieldGroup label="Đơn vị CIC thực hiện">
              <FilledInput
                value={leadUnit}
                onChange={(e) => setLeadUnit(e.target.value)}
                placeholder="VD: Trung tâm Phần mềm"
              />
            </FieldGroup>
            <FieldGroup label="Sale phụ trách">
              <FilledInput
                value={saleOwnerName}
                onChange={(e) => setSaleOwnerName(e.target.value)}
                placeholder="VD: Lê Minh Tuấn"
              />
            </FieldGroup>
            <FieldGroup
              label="Email Sale nhận nhắc hạn"
              tooltip="Hệ thống tự động gửi cảnh báo khi Key thuộc hợp đồng này sắp hết hạn."
            >
              <FilledInput
                type="email"
                value={saleOwnerEmail}
                onChange={(e) => setSaleOwnerEmail(e.target.value)}
                placeholder="sale@cic.com.vn"
              />
            </FieldGroup>
          </div>

          <FieldGroup label="Ghi chú hợp đồng">
            <FilledTextarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FieldGroup>
        </FormSectionCard>

        <FormSectionCard title="2. Danh mục Sản phẩm mua (contract_items)">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Tên sản phẩm sẽ được chốt Snapshot cố định cho Biên bản NĐ30.
            </span>
            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  buildItemFromProduct(activeProducts[0], `row-${Date.now()}-${prev.length}`),
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Thêm dòng sản phẩm</span>
            </button>
          </div>

          <div className="space-y-3">
            {rows.map((row, idx) => {
              const qtyNum = Number.parseInt(row.quantity, 10) || 0;
              const isOverIssued = row.issuedCount > 0 && qtyNum < row.issuedCount;
              const lockedProduct = row.issuedCount > 0;
              return (
                <div
                  key={row.localKey}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 tabular-nums">
                      Dòng #{idx + 1}
                      {row.issuedCount > 0
                        ? ` · Đã cấp ${row.issuedCount} Key`
                        : ""}
                    </span>
                    {!lockedProduct && rows.length > 1 ? (
                      <button
                        type="button"
                        title="Xóa dòng sản phẩm"
                        onClick={() =>
                          setRows((prev) =>
                            prev.filter((item) => item.localKey !== row.localKey),
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <FieldGroup label="Sản phẩm phần mềm" required>
                        <FilledSelect
                          value={row.productId}
                          disabled={lockedProduct}
                          onChange={(e) =>
                            handleProductChange(row.localKey, e.target.value)
                          }
                          required
                        >
                          <option value="">— Chọn sản phẩm —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                        </FilledSelect>
                      </FieldGroup>
                    </div>
                    <FieldGroup label="Số lượng mua" required>
                      <FilledInput
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) =>
                          updateRowField(row.localKey, "quantity", e.target.value)
                        }
                        required
                        className="tabular-nums"
                      />
                    </FieldGroup>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldGroup label="Thời hạn / Phiên bản">
                      <FilledInput
                        value={row.licenseDurationLabel}
                        onChange={(e) =>
                          updateRowField(
                            row.localKey,
                            "licenseDurationLabel",
                            e.target.value,
                          )
                        }
                        placeholder="VD: 12 tháng / Vĩnh viễn"
                      />
                    </FieldGroup>
                    <FieldGroup label="Chính sách bảo hành">
                      <FilledInput
                        value={row.warrantyInfo}
                        onChange={(e) =>
                          updateRowField(row.localKey, "warrantyInfo", e.target.value)
                        }
                        placeholder="VD: Hỗ trợ kỹ thuật 12 tháng"
                      />
                    </FieldGroup>
                  </div>

                  {isOverIssued ? (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span>
                        Số lượng mua ({qtyNum}) đang nhỏ hơn số Key đã cấp ({row.issuedCount}). Vui lòng ghi rõ lý do vào Ghi chú hợp đồng.
                      </span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </FormSectionCard>
      </form>
    </SlideOverPanel>
  );
}

"use client";

import * as React from "react";
import { KeyRound, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  countMatchingPoolStock,
  getRecommendedKeySourceMode,
  isSubscriptionProduct,
  pickNextPendingContractItem,
} from "@/lib/key-source-policy";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import { computeClampedExpiryDateOnly } from "./customer-keys-helpers";
import { IssueCustomerKeysTargetFields } from "./issue-customer-keys-target-fields";
import { IssueCustomerKeysSourceSection } from "./issue-customer-keys-source-section";

interface IssueCustomerKeysDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  contracts: ContractListItem[];
  products: Product[];
  inStockPool: KeyPoolListItem[];
  licenseTypeOptions: string[];
  onIssued: (created: LicenseKeyListItem[], usedPoolCount: number) => void;
}

export function IssueCustomerKeysDrawer({
  open,
  onOpenChange,
  customers,
  contracts,
  products,
  inStockPool,
  licenseTypeOptions,
  onIssued,
}: IssueCustomerKeysDrawerProps) {
  const activeProducts = React.useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  const [sourceMode, setSourceMode] = React.useState<"fifo_pool" | "manual_paste">(
    "fifo_pool",
  );
  const [customerId, setCustomerId] = React.useState("");
  const [contractId, setContractId] = React.useState("");
  const [contractItemId, setContractItemId] = React.useState("");
  const [productId, setProductId] = React.useState("");
  const [version, setVersion] = React.useState("");
  const [licenseTypeLabel, setLicenseTypeLabel] = React.useState("");
  const [quantity, setQuantity] = React.useState("1");
  const [rawText, setRawText] = React.useState("");
  const [issuedAt, setIssuedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [expiredAt, setExpiredAt] = React.useState("");
  const [warrantyInfo, setWarrantyInfo] = React.useState("");
  const [adminNote, setAdminNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const customerContracts = React.useMemo(
    () =>
      contracts.filter(
        (c) =>
          c.contract.customerId === customerId &&
          c.contract.contractStatus !== "cancelled",
      ),
    [contracts, customerId],
  );

  const selectedContract = React.useMemo(
    () => customerContracts.find((c) => c.contract.id === contractId) ?? null,
    [customerContracts, contractId],
  );

  const selectedContractItem = React.useMemo(
    () =>
      selectedContract?.contract.items.find((it) => it.id === contractItemId) ?? null,
    [selectedContract, contractItemId],
  );

  const selectedProduct = React.useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );

  const applyDefaultExpiry = React.useCallback(
    (nextProduct: Product | undefined, nextIssuedAt: string) => {
      if (!nextProduct) return;
      if (nextProduct.expiryMode === "perpetual") {
        setExpiredAt("");
      } else if (
        nextProduct.expiryMode === "fixed_months" &&
        nextProduct.defaultDurationMonths &&
        nextIssuedAt
      ) {
        setExpiredAt(
          computeClampedExpiryDateOnly(nextIssuedAt, nextProduct.defaultDurationMonths),
        );
      }
    },
    [],
  );

  const applyRecommendedSource = React.useCallback(
    (nextProduct: Product | undefined, nextVersion: string | null | undefined) => {
      if (!nextProduct) return;
      const stock = countMatchingPoolStock(inStockPool, {
        productId: nextProduct.id,
        version: nextVersion ?? nextProduct.version ?? null,
      });
      setSourceMode(getRecommendedKeySourceMode(nextProduct, stock));
    },
    [inStockPool],
  );

  React.useEffect(() => {
    if (!open) return;
    const today = new Date().toISOString().slice(0, 10);
    setCustomerId(customers[0]?.id ?? "");
    setContractId("");
    setContractItemId("");
    const firstProd = activeProducts[0];
    setProductId(firstProd?.id ?? "");
    setVersion(firstProd?.version ?? "");
    setLicenseTypeLabel("");
    setQuantity("1");
    setRawText("");
    setIssuedAt(today);
    setExpiredAt(
      firstProd?.expiryMode === "fixed_months" && firstProd.defaultDurationMonths
        ? computeClampedExpiryDateOnly(today, firstProd.defaultDurationMonths)
        : "",
    );
    applyRecommendedSource(firstProd, firstProd?.version);
    setWarrantyInfo("");
    setAdminNote("");
    setErrorMessage(null);
  }, [open, customers, activeProducts, applyRecommendedSource]);

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    setContractId("");
    setContractItemId("");
  }

  function handleContractChange(nextContractId: string) {
    setContractId(nextContractId);
    if (!nextContractId) {
      setContractItemId("");
      return;
    }
    const found = customerContracts.find((c) => c.contract.id === nextContractId);
    const nextItem = pickNextPendingContractItem(found?.contract.items ?? []);
    if (nextItem) {
      setContractItemId(nextItem.id);
      if (nextItem.productId) {
        const prod = products.find((p) => p.id === nextItem.productId);
        setProductId(nextItem.productId);
        applyDefaultExpiry(prod, issuedAt);
        applyRecommendedSource(prod, nextItem.version);
      }
      setVersion(nextItem.version ?? "");
      setWarrantyInfo(nextItem.warrantyInfo ?? "");
    } else {
      setContractItemId("");
    }
  }

  function handleContractItemChange(nextItemId: string) {
    setContractItemId(nextItemId);
    const item = selectedContract?.contract.items.find((it) => it.id === nextItemId);
    if (!item) return;
    if (item.productId) {
      const prod = products.find((p) => p.id === item.productId);
      setProductId(item.productId);
      applyDefaultExpiry(prod, issuedAt);
      applyRecommendedSource(prod, item.version);
    }
    setVersion(item.version ?? "");
    setWarrantyInfo(item.warrantyInfo ?? "");
  }

  function handleProductChange(nextProductId: string) {
    setProductId(nextProductId);
    const prod = products.find((p) => p.id === nextProductId);
    setVersion(prod?.version ?? "");
    applyDefaultExpiry(prod, issuedAt);
    applyRecommendedSource(prod, prod?.version);
  }

  const parsedPasteCount = React.useMemo(
    () =>
      rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean).length,
    [rawText],
  );

  const requestedCount =
    sourceMode === "fifo_pool"
      ? Math.max(1, Number.parseInt(quantity, 10) || 1)
      : parsedPasteCount;

  const matchingStockCount = React.useMemo(
    () =>
      countMatchingPoolStock(inStockPool, {
        productId,
        version,
        licenseTypeLabel,
      }),
    [inStockPool, productId, version, licenseTypeLabel],
  );

  const overIssuanceInfo =
    selectedContractItem &&
    selectedContractItem.issuedCount + requestedCount > selectedContractItem.quantity
      ? {
          projected: selectedContractItem.issuedCount + requestedCount,
          purchased: selectedContractItem.quantity,
        }
      : null;

  const isAdminNoteRequired = !contractId || overIssuanceInfo !== null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/customer-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceMode,
          customerId,
          contractId: contractId || null,
          contractItemId: contractItemId || null,
          productId,
          version: version.trim() || null,
          licenseTypeLabel: licenseTypeLabel.trim() || null,
          quantity: sourceMode === "fifo_pool" ? requestedCount : undefined,
          rawText: sourceMode === "manual_paste" ? rawText : undefined,
          issuedAt: issuedAt || null,
          expiredAt: expiredAt || null,
          warrantyInfo: warrantyInfo.trim() || null,
          adminNote: adminNote.trim() || null,
        }),
      });
      const json = (await res.json()) as { data?: LicenseKeyListItem[]; error?: string };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể cấp Key cho khách hàng.");
        return;
      }
      onIssued(json.data, sourceMode === "fifo_pool" ? json.data.length : 0);
      toast.success(`Đã cấp thành công ${json.data.length} bản quyền cho khách hàng.`);
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi cấp Key cho khách hàng.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Cấp Key cho Khách hàng"
      footer={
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
            form="issue-customer-keys-form"
            className="btn-primary-cic inline-flex items-center gap-1.5"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>
              {sourceMode === "fifo_pool"
                ? `Rút & Cấp ${requestedCount} Key`
                : `Cấp ${parsedPasteCount || 0} Key`}
            </span>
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

      <form id="issue-customer-keys-form" onSubmit={handleSubmit} className="space-y-4">
        <IssueCustomerKeysTargetFields
          customers={customers}
          customerId={customerId}
          onCustomerChange={handleCustomerChange}
          customerContracts={customerContracts}
          contractId={contractId}
          onContractChange={handleContractChange}
          selectedContract={selectedContract}
          contractItemId={contractItemId}
          onContractItemChange={handleContractItemChange}
          activeProducts={activeProducts}
          productId={productId}
          onProductChange={handleProductChange}
          version={version}
          onVersionChange={setVersion}
          licenseTypeOptions={licenseTypeOptions}
          licenseTypeLabel={licenseTypeLabel}
          onLicenseTypeChange={setLicenseTypeLabel}
        />

        <IssueCustomerKeysSourceSection
          sourceMode={sourceMode}
          onSourceModeChange={setSourceMode}
          quantity={quantity}
          onQuantityChange={setQuantity}
          requestedCount={requestedCount}
          matchingStockCount={matchingStockCount}
          rawText={rawText}
          onRawTextChange={setRawText}
          overIssuanceInfo={overIssuanceInfo}
          isSubscription={isSubscriptionProduct(selectedProduct)}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="issue-date"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Ngày bàn giao
            </label>
            <input
              id="issue-date"
              type="date"
              value={issuedAt}
              onChange={(e) => {
                setIssuedAt(e.target.value);
                applyDefaultExpiry(selectedProduct ?? undefined, e.target.value);
              }}
              className="input-cic tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="issue-expiry"
              className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              <span>Ngày hết hạn</span>
              <InfoTooltip content="Tự tính cộng số tháng từ ngày bàn giao theo chuẩn cuối tháng với gói thuê bao; để trống với bản quyền Vĩnh viễn. Có thể sửa tay nếu cần." />
            </label>
            <input
              id="issue-expiry"
              type="date"
              value={expiredAt}
              onChange={(e) => setExpiredAt(e.target.value)}
              className="input-cic tabular-nums"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="issue-warranty"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Chế độ bảo hành / hỗ trợ
          </label>
          <input
            id="issue-warranty"
            type="text"
            value={warrantyInfo}
            onChange={(e) => setWarrantyInfo(e.target.value)}
            placeholder="VD: Hỗ trợ kỹ thuật 12 tháng"
            className="input-cic"
          />
        </div>

        <div>
          <label
            htmlFor="issue-admin-note"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Ghi chú nội bộ {isAdminNoteRequired ? "*" : ""}
          </label>
          <textarea
            id="issue-admin-note"
            required={isAdminNoteRequired}
            rows={2}
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder={
              !contractId
                ? "Bắt buộc ghi lý do cấp Key Demo / dùng thử / bảo hành lẻ..."
                : overIssuanceInfo
                  ? "Bắt buộc ghi lý do cấp vượt số lượng Hợp đồng..."
                  : "Ghi chú thêm cho đợt bàn giao (tùy chọn)..."
            }
            className="input-cic min-h-[72px] py-2"
          />
        </div>
      </form>
    </SlideOverPanel>
  );
}

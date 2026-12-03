"use client";

import * as React from "react";
import { Loader2, Zap } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { addMonthsClampedDateOnly } from "@/lib/date-utils";
import {
  countMatchingPoolStock,
  getRecommendedKeySourceMode,
  pickNextPendingContractItem,
} from "@/lib/key-source-policy";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import type { PortalAccountListItem } from "@/features/customer-contacts/schema";
import type { QuickHandoverResult } from "@/features/quick-handover/schema";
import {
  QuickHandoverCustomerBlock,
  type QuickNewContractDraft,
  type QuickNewCustomerDraft,
} from "./quick-handover-customer-block";
import { QuickHandoverKeysBlock } from "./quick-handover-keys-block";
import { QuickHandoverOutputBlock } from "./quick-handover-output-block";
import { QuickHandoverResultView } from "./quick-handover-result-view";

interface QuickHandoverDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  contracts: ContractListItem[];
  products: Product[];
  inStockPool: KeyPoolListItem[];
  portalAccounts: PortalAccountListItem[];
  licenseTypeOptions: string[];
  initialContractId?: string | null;
  onCompleted: (result: QuickHandoverResult) => void;
}

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_CUSTOMER: QuickNewCustomerDraft = {
  entityType: "enterprise",
  taxCode: "",
  companyName: "",
  address: "",
  province: "",
  representativeName: "",
  representativeTitle: "",
  phone: "",
  email: "",
  saleOwnerName: "",
  saleOwnerEmail: "",
};

function makeEmptyContract(): QuickNewContractDraft {
  return {
    contractCode: "",
    signedDate: todayDateOnly(),
    saleOwnerName: "",
    saleOwnerEmail: "",
    warrantyInfo: "12 tháng hỗ trợ kỹ thuật",
  };
}

export function QuickHandoverDrawer({
  open,
  onOpenChange,
  customers,
  contracts,
  products,
  inStockPool,
  portalAccounts,
  licenseTypeOptions,
  initialContractId = null,
  onCompleted,
}: QuickHandoverDrawerProps) {
  const [customerMode, setCustomerMode] = React.useState<"existing" | "new">("existing");
  const [selectedCustomerId, setSelectedCustomerId] = React.useState("");
  const [newCustomer, setNewCustomer] = React.useState<QuickNewCustomerDraft>(EMPTY_CUSTOMER);

  const [contractMode, setContractMode] = React.useState<"existing" | "new">("existing");
  const [selectedContractId, setSelectedContractId] = React.useState("");
  const [selectedContractItemId, setSelectedContractItemId] = React.useState("");
  const [newContract, setNewContract] = React.useState<QuickNewContractDraft>(makeEmptyContract);

  const [selectedProductId, setSelectedProductId] = React.useState("");
  const [version, setVersion] = React.useState("");
  const [licenseTypeLabel, setLicenseTypeLabel] = React.useState("");
  const [sourceMode, setSourceMode] = React.useState<"fifo_pool" | "manual_paste">("fifo_pool");
  const [quantity, setQuantity] = React.useState(1);
  const [rawText, setRawText] = React.useState("");
  const [issuedAt, setIssuedAt] = React.useState(todayDateOnly);
  const [expiredAt, setExpiredAt] = React.useState("");
  const [adminNote, setAdminNote] = React.useState("");

  const [enablePortal, setEnablePortal] = React.useState(true);
  const [portalContactEmail, setPortalContactEmail] = React.useState("");
  const [portalContactName, setPortalContactName] = React.useState("");
  const [portalContactPhone, setPortalContactPhone] = React.useState("");

  const [issueHandoverDoc, setIssueHandoverDoc] = React.useState(true);
  const [keyDisplayMode, setKeyDisplayMode] = React.useState<"masked" | "full">("masked");
  const [customerRepresentativeName, setCustomerRepresentativeName] = React.useState("");
  const [sendNotificationEmail, setSendNotificationEmail] = React.useState(true);

  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<QuickHandoverResult | null>(null);

  const selectedCustomer = React.useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const selectedContract = React.useMemo(
    () => contracts.find((c) => c.contract.id === selectedContractId) ?? null,
    [contracts, selectedContractId],
  );

  const customerContacts = React.useMemo(
    () =>
      customerMode === "existing" && selectedCustomerId
        ? portalAccounts.filter((a) => a.contact.customerId === selectedCustomerId)
        : [],
    [portalAccounts, customerMode, selectedCustomerId],
  );

  function resetWizard() {
    setCustomerMode("existing");
    setSelectedCustomerId("");
    setNewCustomer(EMPTY_CUSTOMER);
    setContractMode("existing");
    setSelectedContractId("");
    setSelectedContractItemId("");
    setNewContract(makeEmptyContract());
    setSelectedProductId("");
    setVersion("");
    setLicenseTypeLabel("");
    setSourceMode("fifo_pool");
    setQuantity(1);
    setRawText("");
    setIssuedAt(todayDateOnly());
    setExpiredAt("");
    setAdminNote("");
    setEnablePortal(true);
    setPortalContactEmail("");
    setPortalContactName("");
    setPortalContactPhone("");
    setIssueHandoverDoc(true);
    setKeyDisplayMode("masked");
    setCustomerRepresentativeName("");
    setSendNotificationEmail(true);
    setResult(null);
  }

  const prefillCustomerProfile = React.useCallback(
    (cust: Customer | null) => {
      if (!cust) return;
      setNewContract((prev) => ({
        ...prev,
        saleOwnerName: cust.saleOwnerName ?? prev.saleOwnerName,
        saleOwnerEmail: cust.saleOwnerEmail ?? prev.saleOwnerEmail,
      }));
      setCustomerRepresentativeName(cust.representativeName ?? "");
      const primaryContact = portalAccounts.find(
        (a) => a.contact.customerId === cust.id && a.contact.isActive,
      );
      setPortalContactEmail(primaryContact?.contact.email ?? cust.email ?? "");
      setPortalContactName(primaryContact?.contact.fullName ?? cust.representativeName ?? "");
      setPortalContactPhone(primaryContact?.contact.phone ?? cust.phone ?? "");
    },
    [portalAccounts],
  );

  const applyProductDefaults = React.useCallback(
    (productId: string, overrideVersion?: string | null, baseIssuedAt?: string) => {
      setSelectedProductId(productId);
      const prod = products.find((p) => p.id === productId) ?? null;
      if (!prod) return;
      const nextVersion = overrideVersion ?? prod.version ?? "";
      setVersion(nextVersion);
      const refDate = baseIssuedAt ?? issuedAt;
      setExpiredAt(
        prod.expiryMode === "fixed_months" && prod.defaultDurationMonths && refDate
          ? addMonthsClampedDateOnly(refDate, prod.defaultDurationMonths)
          : "",
      );
      const stock = countMatchingPoolStock(inStockPool, {
        productId,
        version: nextVersion,
      });
      setSourceMode(getRecommendedKeySourceMode(prod, stock));
    },
    [products, inStockPool, issuedAt],
  );

  const handleSelectContract = React.useCallback(
    (nextContractId: string) => {
      setSelectedContractId(nextContractId);
      const found = contracts.find((c) => c.contract.id === nextContractId) ?? null;
      const nextItem = pickNextPendingContractItem(found?.contract.items ?? []);
      if (nextItem) {
        setSelectedContractItemId(nextItem.id);
        if (nextItem.productId) {
          applyProductDefaults(nextItem.productId, nextItem.version);
        }
      } else {
        setSelectedContractItemId("");
      }
    },
    [contracts, applyProductDefaults],
  );

  const appliedContractRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!open) {
      appliedContractRef.current = null;
      return;
    }
    if (!initialContractId || appliedContractRef.current === initialContractId) return;
    const target = contracts.find((c) => c.contract.id === initialContractId);
    if (!target) return;
    appliedContractRef.current = initialContractId;
    setResult(null);
    setCustomerMode("existing");
    setSelectedCustomerId(target.contract.customerId);
    setContractMode("existing");
    prefillCustomerProfile(
      customers.find((c) => c.id === target.contract.customerId) ?? null,
    );
    handleSelectContract(target.contract.id);
  }, [open, initialContractId, contracts, customers, prefillCustomerProfile, handleSelectContract]);

  function handleSelectCustomer(nextCustomerId: string) {
    setSelectedCustomerId(nextCustomerId);
    const cust = customers.find((c) => c.id === nextCustomerId) ?? null;
    const firstContract =
      contracts.find(
        (c) =>
          c.contract.customerId === nextCustomerId &&
          c.contract.contractStatus !== "cancelled",
      ) ?? null;
    if (firstContract) {
      setContractMode("existing");
      handleSelectContract(firstContract.contract.id);
    } else {
      setSelectedContractId("");
      setSelectedContractItemId("");
      if (nextCustomerId) setContractMode("new");
    }
    prefillCustomerProfile(cust);
  }

  function handleSelectContractItem(itemId: string) {
    setSelectedContractItemId(itemId);
    const item = selectedContract?.contract.items.find((it) => it.id === itemId);
    if (item?.productId) {
      applyProductDefaults(item.productId, item.version);
    }
  }

  function handleIssuedAtChange(nextDate: string) {
    setIssuedAt(nextDate);
    const prod = products.find((p) => p.id === selectedProductId);
    if (prod?.expiryMode === "fixed_months" && prod.defaultDurationMonths && nextDate) {
      setExpiredAt(addMonthsClampedDateOnly(nextDate, prod.defaultDurationMonths));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProductId) {
      toast.error("Vui lòng chọn sản phẩm phần mềm cần bàn giao.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerMode,
        customerId: customerMode === "existing" ? selectedCustomerId || null : null,
        newCustomer: customerMode === "new" ? newCustomer : null,
        contractMode: customerMode === "new" ? "new" : contractMode,
        contractId:
          customerMode === "existing" && contractMode === "existing"
            ? selectedContractId || null
            : null,
        contractItemId:
          customerMode === "existing" && contractMode === "existing"
            ? selectedContractItemId || null
            : null,
        newContract:
          customerMode === "new" || contractMode === "new" ? newContract : null,
        productId: selectedProductId,
        version: version.trim() || null,
        licenseTypeLabel: licenseTypeLabel || null,
        sourceMode,
        quantity: sourceMode === "fifo_pool" ? quantity : undefined,
        rawText: sourceMode === "manual_paste" ? rawText : undefined,
        issuedAt,
        expiredAt: expiredAt.trim() || null,
        adminNote: adminNote.trim() || null,
        enablePortal,
        portalContactEmail: enablePortal ? portalContactEmail.trim() || null : null,
        portalContactName: enablePortal ? portalContactName.trim() || null : null,
        portalContactPhone: enablePortal ? portalContactPhone.trim() || null : null,
        issueHandoverDoc,
        keyDisplayMode,
        customerRepresentativeName: customerRepresentativeName.trim() || null,
        customerRepresentativeTitle:
          selectedCustomer?.representativeTitle ??
          newCustomer.representativeTitle ??
          null,
        sendNotificationEmail,
      };

      const res = await fetch("/api/admin/quick-handover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: QuickHandoverResult;
        error?: string;
      };

      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể hoàn tất bàn giao Key nhanh.");
        return;
      }

      setResult(json.data);
      onCompleted(json.data);
      toast.success(
        `Đã bàn giao ${json.data.issuedKeys.length} bản quyền thành công${
          json.data.handoverDoc ? ` kèm Biên bản ${json.data.handoverDoc.doc.docNumber}` : ""
        }.`,
      );
    } catch {
      toast.error("Lỗi kết nối máy chủ khi thực hiện bàn giao nhanh.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && (result || appliedContractRef.current)) {
          resetWizard();
        }
        onOpenChange(nextOpen);
      }}
      title="Bàn giao Key nhanh"
      size="xl"
      footer={
        result ? (
          <div className="flex w-full items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetWizard();
                onOpenChange(false);
              }}
              className="btn-primary-cic"
            >
              Hoàn tất &amp; Đóng
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-slate-500">
              Tự động đồng bộ Kho, Hợp đồng &amp; Biên bản
            </span>
            <div className="flex items-center gap-2">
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
                form="quick-handover-form"
                disabled={submitting}
                className="btn-primary-cic inline-flex items-center gap-1.5"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" strokeWidth={1.75} />
                )}
                <span>Xác nhận bàn giao</span>
              </button>
            </div>
          </div>
        )
      }
    >
      {result ? (
        <QuickHandoverResultView result={result} onStartAnother={resetWizard} />
      ) : (
        <form id="quick-handover-form" onSubmit={handleSubmit} className="space-y-4">
          <QuickHandoverCustomerBlock
            customers={customers}
            contracts={contracts}
            customerMode={customerMode}
            onCustomerModeChange={setCustomerMode}
            selectedCustomerId={selectedCustomerId}
            onSelectCustomerId={handleSelectCustomer}
            newCustomer={newCustomer}
            onNewCustomerChange={(patch) =>
              setNewCustomer((prev) => ({ ...prev, ...patch }))
            }
            contractMode={customerMode === "new" ? "new" : contractMode}
            onContractModeChange={setContractMode}
            selectedContractId={selectedContractId}
            onSelectContractId={handleSelectContract}
            newContract={newContract}
            onNewContractChange={(patch) =>
              setNewContract((prev) => ({ ...prev, ...patch }))
            }
          />

          <QuickHandoverKeysBlock
            contractMode={customerMode === "new" ? "new" : contractMode}
            contractItems={selectedContract?.contract.items ?? []}
            products={products}
            inStockPool={inStockPool}
            licenseTypeOptions={licenseTypeOptions}
            selectedContractItemId={selectedContractItemId}
            onSelectContractItemId={handleSelectContractItem}
            selectedProductId={selectedProductId}
            onSelectProductId={(pid) => applyProductDefaults(pid)}
            version={version}
            onVersionChange={setVersion}
            licenseTypeLabel={licenseTypeLabel}
            onLicenseTypeLabelChange={setLicenseTypeLabel}
            sourceMode={sourceMode}
            onSourceModeChange={setSourceMode}
            quantity={quantity}
            onQuantityChange={setQuantity}
            rawText={rawText}
            onRawTextChange={setRawText}
            issuedAt={issuedAt}
            onIssuedAtChange={handleIssuedAtChange}
            expiredAt={expiredAt}
            onExpiredAtChange={setExpiredAt}
            adminNote={adminNote}
            onAdminNoteChange={setAdminNote}
          />

          <QuickHandoverOutputBlock
            customerContacts={customerContacts}
            enablePortal={enablePortal}
            onEnablePortalChange={setEnablePortal}
            portalContactEmail={portalContactEmail}
            onPortalContactEmailChange={setPortalContactEmail}
            portalContactName={portalContactName}
            onPortalContactNameChange={setPortalContactName}
            portalContactPhone={portalContactPhone}
            onPortalContactPhoneChange={setPortalContactPhone}
            issueHandoverDoc={issueHandoverDoc}
            onIssueHandoverDocChange={setIssueHandoverDoc}
            keyDisplayMode={keyDisplayMode}
            onKeyDisplayModeChange={setKeyDisplayMode}
            customerRepresentativeName={customerRepresentativeName}
            onCustomerRepresentativeNameChange={setCustomerRepresentativeName}
            sendNotificationEmail={sendNotificationEmail}
            onSendNotificationEmailChange={setSendNotificationEmail}
          />
        </form>
      )}
    </SlideOverPanel>
  );
}

"use client";

import * as React from "react";
import { FilePlus2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { siteConfig } from "@/config/site";
import { buildDefaultNd30LegalBases } from "@/lib/nd30-format";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import type {
  HandoverDocType,
  HandoverDocumentListItem,
  KeyDisplayMode,
} from "@/features/handover-documents/schema";
import { CreateHandoverDocKeyPicker } from "./create-handover-doc-key-picker";
import { CreateHandoverDocPartiesFields } from "./create-handover-doc-parties-fields";

interface CreateHandoverDocDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  contracts: ContractListItem[];
  customerKeys: LicenseKeyListItem[];
  activeBbbgKeyIds: ReadonlySet<string>;
  revokedDocs: HandoverDocumentListItem[];
  initialReplaceDoc: HandoverDocumentListItem | null;
  nextBbbgPreview: string;
  nextGxnPreview: string;
  onCreated: (created: HandoverDocumentListItem) => void;
}

export function CreateHandoverDocDrawer({
  open,
  onOpenChange,
  customers,
  contracts,
  customerKeys,
  activeBbbgKeyIds,
  revokedDocs,
  initialReplaceDoc,
  nextBbbgPreview,
  nextGxnPreview,
  onCreated,
}: CreateHandoverDocDrawerProps) {
  const [docType, setDocType] = React.useState<HandoverDocType>("handover_minute");
  const [customerId, setCustomerId] = React.useState("");
  const [contractId, setContractId] = React.useState("");
  const [snapshotSource, setSnapshotSource] = React.useState<
    "selected_keys" | "contract_items"
  >("selected_keys");
  const [selectedKeyIds, setSelectedKeyIds] = React.useState<string[]>([]);
  const [keyDisplayMode, setKeyDisplayMode] = React.useState<KeyDisplayMode>("masked");
  const [issuePlace, setIssuePlace] = React.useState<string>(
    siteConfig.legalIssuer.defaultIssuePlace,
  );
  const [issueDate, setIssueDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [senderRepName, setSenderRepName] = React.useState<string>(
    siteConfig.legalIssuer.defaultSenderRepName,
  );
  const [senderRepTitle, setSenderRepTitle] = React.useState<string>(
    siteConfig.legalIssuer.defaultSenderRepTitle,
  );
  const [senderAuthNote, setSenderAuthNote] = React.useState("");
  const [receiverRepName, setReceiverRepName] = React.useState("");
  const [receiverRepTitle, setReceiverRepTitle] = React.useState("");
  const [receiverItContact, setReceiverItContact] = React.useState("");
  const [receiverAddress, setReceiverAddress] = React.useState("");
  const [receiverPhone, setReceiverPhone] = React.useState("");
  const [legalBasesText, setLegalBasesText] = React.useState("");
  const [legalBasesDirty, setLegalBasesDirty] = React.useState(false);
  const [copiesCount, setCopiesCount] = React.useState("4");
  const [replacesDocId, setReplacesDocId] = React.useState("");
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

  const eligibleKeys = React.useMemo(
    () =>
      customerKeys.filter((row) => {
        if (row.key.customerId !== customerId) return false;
        if (row.key.vendorStatus === "revoked") return false;
        if (contractId && row.key.contractId !== contractId) return false;
        return true;
      }),
    [customerKeys, customerId, contractId],
  );

  const customerRevokedDocs = React.useMemo(
    () => revokedDocs.filter((d) => d.doc.customerId === customerId),
    [revokedDocs, customerId],
  );

  const syncCustomerDefaults = React.useCallback(
    (nextCustomerId: string) => {
      const found = customers.find((c) => c.id === nextCustomerId);
      setReceiverRepName(found?.representativeName ?? "");
      setReceiverRepTitle(found?.representativeTitle ?? "");
      setReceiverItContact(found?.email ?? "");
      setReceiverAddress(found?.address ?? "");
      setReceiverPhone(found?.phone ?? "");
    },
    [customers],
  );

  React.useEffect(() => {
    if (!open || legalBasesDirty) return;
    const cust = customers.find((c) => c.id === customerId);
    const cont = contracts.find((c) => c.contract.id === contractId)?.contract;
    const lines = buildDefaultNd30LegalBases({
      docType,
      companyName: cust?.companyName ?? "",
      contractCode: cont?.contractCode ?? null,
      signedDate: cont?.signedDate ?? null,
    });
    setLegalBasesText(lines.join("\n"));
  }, [open, legalBasesDirty, docType, customerId, contractId, customers, contracts]);

  React.useEffect(() => {
    if (!open) return;
    const today = new Date().toISOString().slice(0, 10);
    setIssuePlace(siteConfig.legalIssuer.defaultIssuePlace);
    setIssueDate(today);
    setSenderRepName(siteConfig.legalIssuer.defaultSenderRepName);
    setSenderRepTitle(siteConfig.legalIssuer.defaultSenderRepTitle);
    setSenderAuthNote("");
    setLegalBasesDirty(false);
    setCopiesCount("4");
    setErrorMessage(null);

    if (initialReplaceDoc) {
      setDocType(initialReplaceDoc.doc.docType);
      setCustomerId(initialReplaceDoc.doc.customerId);
      setContractId(initialReplaceDoc.doc.contractId ?? "");
      setReplacesDocId(initialReplaceDoc.doc.id);
      setSnapshotSource(
        initialReplaceDoc.doc.docType === "usage_certificate"
          ? "contract_items"
          : "selected_keys",
      );
      setKeyDisplayMode(
        initialReplaceDoc.doc.docType === "usage_certificate"
          ? "summary_only"
          : "masked",
      );
      setSelectedKeyIds([]);
      syncCustomerDefaults(initialReplaceDoc.doc.customerId);
      return;
    }

    const firstCust = customers[0]?.id ?? "";
    setDocType("handover_minute");
    setCustomerId(firstCust);
    setContractId("");
    setReplacesDocId("");
    setSnapshotSource("selected_keys");
    setKeyDisplayMode("masked");
    setSelectedKeyIds([]);
    syncCustomerDefaults(firstCust);
  }, [open, initialReplaceDoc, customers, syncCustomerDefaults]);

  function handleDocTypeChange(nextType: HandoverDocType) {
    setDocType(nextType);
    if (nextType === "usage_certificate") {
      setKeyDisplayMode("summary_only");
    } else {
      setSnapshotSource("selected_keys");
      setKeyDisplayMode("masked");
    }
  }

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    setContractId("");
    setSelectedKeyIds([]);
    setReplacesDocId("");
    syncCustomerDefaults(nextCustomerId);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/handover-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          customerId,
          contractId: contractId || null,
          snapshotSource:
            docType === "handover_minute" ? "selected_keys" : snapshotSource,
          licenseKeyIds:
            docType === "usage_certificate" && snapshotSource === "contract_items"
              ? []
              : selectedKeyIds,
          keyDisplayMode:
            docType === "usage_certificate" ? "summary_only" : keyDisplayMode,
          issuePlace: issuePlace.trim() || siteConfig.legalIssuer.defaultIssuePlace,
          issueDate,
          legalBases: legalBasesText
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean),
          senderRepName: senderRepName.trim(),
          senderRepTitle: senderRepTitle.trim(),
          senderAuthNote: senderAuthNote.trim() || null,
          receiverRepName: receiverRepName.trim() || null,
          receiverRepTitle: receiverRepTitle.trim() || null,
          receiverItContact: receiverItContact.trim() || null,
          receiverAddressOverride: receiverAddress.trim() || null,
          receiverPhoneOverride: receiverPhone.trim() || null,
          copiesCount: Number.parseInt(copiesCount, 10) || 4,
          replacesDocId: replacesDocId || null,
        }),
      });
      const json = (await res.json()) as {
        data?: HandoverDocumentListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể phát hành văn bản mới.");
        return;
      }

      onCreated(json.data);
      toast.success(`Đã phát hành văn bản ${json.data.doc.docNumber} thành công.`);
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi phát hành văn bản.");
    } finally {
      setSubmitting(false);
    }
  }

  const previewDocNumber =
    docType === "handover_minute" ? nextBbbgPreview : nextGxnPreview;

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Lập Văn bản Pháp lý (Nghị định 30)"
      description={`Số dự kiến: ${previewDocNumber} (số chính thức được chốt tự động khi lưu)`}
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
            form="create-handover-doc-form"
            className="btn-primary-cic inline-flex items-center gap-1.5"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <FilePlus2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Phát hành văn bản</span>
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

      <form id="create-handover-doc-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="inline-flex w-full rounded-xl bg-slate-100 p-1 text-[12.5px] font-medium">
          <button
            type="button"
            onClick={() => handleDocTypeChange("handover_minute")}
            className={`flex-1 rounded-lg px-3 py-1.5 transition-colors ${
              docType === "handover_minute"
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Biên bản bàn giao (2 bên ký)
          </button>
          <button
            type="button"
            onClick={() => handleDocTypeChange("usage_certificate")}
            className={`flex-1 rounded-lg px-3 py-1.5 transition-colors ${
              docType === "usage_certificate"
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Giấy xác nhận bản quyền (Đấu thầu)
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="doc-customer"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Khách hàng thụ hưởng *
            </label>
            <select
              id="doc-customer"
              required
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="input-cic"
            >
              <option value="">-- Chọn khách hàng --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.taxCode})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="doc-contract"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Hợp đồng tham chiếu
            </label>
            <select
              id="doc-contract"
              value={contractId}
              onChange={(e) => {
                setContractId(e.target.value);
                setSelectedKeyIds([]);
              }}
              className="input-cic"
            >
              <option value="">Tất cả Key của khách hàng (không lọc theo HĐ)</option>
              {customerContracts.map((c) => (
                <option key={c.contract.id} value={c.contract.id}>
                  {c.contract.contractCode} ({c.totalIssued}/{c.totalQuantity} đã cấp)
                </option>
              ))}
            </select>
          </div>

          {customerRevokedDocs.length > 0 ? (
            <div className="sm:col-span-2">
              <label
                htmlFor="doc-replaces"
                className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                <span>Thay thế cho văn bản đã thu hồi (tùy chọn)</span>
                <InfoTooltip content="Khi liên kết, người kiểm tra quét QR trên văn bản cũ sẽ thấy đường dẫn bấm sang văn bản mới này." />
              </label>
              <select
                id="doc-replaces"
                value={replacesDocId}
                onChange={(e) => setReplacesDocId(e.target.value)}
                className="input-cic"
              >
                <option value="">-- Không phải bản thay thế --</option>
                {customerRevokedDocs.map((d) => (
                  <option key={d.doc.id} value={d.doc.id}>
                    {d.doc.docNumber} (Thu hồi ngày {d.doc.revokedAt?.slice(0, 10) ?? "—"})
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <CreateHandoverDocKeyPicker
          docType={docType}
          snapshotSource={snapshotSource}
          onSnapshotSourceChange={setSnapshotSource}
          keyDisplayMode={keyDisplayMode}
          onKeyDisplayModeChange={setKeyDisplayMode}
          eligibleKeys={eligibleKeys}
          selectedKeyIds={selectedKeyIds}
          activeBbbgKeyIds={activeBbbgKeyIds}
          onToggleKey={(kid) =>
            setSelectedKeyIds((prev) =>
              prev.includes(kid) ? prev.filter((id) => id !== kid) : [...prev, kid],
            )
          }
          onSelectAllUnissued={() =>
            setSelectedKeyIds(
              eligibleKeys
                .filter((k) => !activeBbbgKeyIds.has(k.key.id))
                .map((k) => k.key.id),
            )
          }
        />

        <CreateHandoverDocPartiesFields
          issuePlace={issuePlace}
          onIssuePlaceChange={setIssuePlace}
          issueDate={issueDate}
          onIssueDateChange={setIssueDate}
          copiesCount={copiesCount}
          onCopiesCountChange={setCopiesCount}
          senderRepName={senderRepName}
          onSenderRepNameChange={setSenderRepName}
          senderRepTitle={senderRepTitle}
          onSenderRepTitleChange={setSenderRepTitle}
          senderAuthNote={senderAuthNote}
          onSenderAuthNoteChange={setSenderAuthNote}
          receiverRepName={receiverRepName}
          onReceiverRepNameChange={setReceiverRepName}
          receiverRepTitle={receiverRepTitle}
          onReceiverRepTitleChange={setReceiverRepTitle}
          receiverItContact={receiverItContact}
          onReceiverItContactChange={setReceiverItContact}
          receiverAddress={receiverAddress}
          onReceiverAddressChange={setReceiverAddress}
          receiverPhone={receiverPhone}
          onReceiverPhoneChange={setReceiverPhone}
          legalBasesText={legalBasesText}
          onLegalBasesTextChange={(val) => {
            setLegalBasesDirty(true);
            setLegalBasesText(val);
          }}
        />
      </form>
    </SlideOverPanel>
  );
}

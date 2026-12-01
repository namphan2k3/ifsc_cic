"use client";

import * as React from "react";
import Link from "next/link";
import {
  Ban,
  Download,
  ExternalLink,
  FilePlus2,
  Printer,
  RefreshCw,
  Search,
} from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  DOC_STATUS_LABELS,
  DOC_TYPE_LABELS,
  type HandoverDocStatus,
  type HandoverDocType,
  type HandoverDocumentListItem,
} from "@/features/handover-documents/schema";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import { Nd30A4Preview } from "./nd30-a4-preview";
import { CreateHandoverDocDrawer } from "./create-handover-doc-drawer";
import { RevokeHandoverDocDialog } from "./revoke-handover-doc-dialog";

interface AdminHandoverDocsClientProps {
  initialDocs: HandoverDocumentListItem[];
  customers: Customer[];
  contracts: ContractListItem[];
  customerKeys: LicenseKeyListItem[];
  initialActiveBbbgKeyIds: string[];
  nextBbbgPreview: string;
  nextGxnPreview: string;
  canManage: boolean;
  initialSelectedDocId?: string | null;
}

const STATUS_BADGE_CLASS: Record<HandoverDocStatus, string> = {
  draft: "bg-slate-100 text-slate-600",
  issued: "bg-emerald-50 text-emerald-700",
  revoked: "bg-rose-50 text-rose-700",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function AdminHandoverDocsClient({
  initialDocs,
  customers,
  contracts,
  customerKeys,
  initialActiveBbbgKeyIds,
  nextBbbgPreview,
  nextGxnPreview,
  canManage,
  initialSelectedDocId,
}: AdminHandoverDocsClientProps) {
  const [docs, setDocs] = React.useState<HandoverDocumentListItem[]>(initialDocs);
  const [activeBbbgKeyIds, setActiveBbbgKeyIds] = React.useState<Set<string>>(
    () => new Set(initialActiveBbbgKeyIds),
  );
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<HandoverDocType | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<HandoverDocStatus | "all">("all");
  const [selectedId, setSelectedId] = React.useState<string>(() => {
    if (
      initialSelectedDocId &&
      initialDocs.some((d) => d.doc.id === initialSelectedDocId)
    ) {
      return initialSelectedDocId;
    }
    return initialDocs[0]?.doc.id ?? "";
  });
  const [createOpen, setCreateOpen] = React.useState(false);
  const [replaceTarget, setReplaceTarget] =
    React.useState<HandoverDocumentListItem | null>(null);
  const [revokeTarget, setRevokeTarget] =
    React.useState<HandoverDocumentListItem | null>(null);

  const filteredDocs = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((item) => {
      if (typeFilter !== "all" && item.doc.docType !== typeFilter) return false;
      if (statusFilter !== "all" && item.doc.docStatus !== statusFilter) return false;
      if (q) {
        const hit =
          item.doc.docNumber.toLowerCase().includes(q) ||
          item.doc.verificationCode.toLowerCase().includes(q) ||
          item.doc.customerSnapshot.companyName.toLowerCase().includes(q) ||
          item.doc.customerSnapshot.taxCode.toLowerCase().includes(q) ||
          (item.doc.contractCodeSnapshot?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [docs, search, typeFilter, statusFilter]);

  const selectedItem = React.useMemo(
    () =>
      filteredDocs.find((d) => d.doc.id === selectedId) ??
      docs.find((d) => d.doc.id === selectedId) ??
      filteredDocs[0] ??
      null,
    [filteredDocs, docs, selectedId],
  );

  const revokedDocs = React.useMemo(
    () => docs.filter((d) => d.doc.docStatus === "revoked"),
    [docs],
  );

  function handleCreated(created: HandoverDocumentListItem) {
    setDocs((prev) => {
      const updated = prev.map((row) =>
        created.doc.replacesDocId && row.doc.id === created.doc.replacesDocId
          ? {
              ...row,
              replacementDocNumber: created.doc.docNumber,
              replacementVerificationCode: created.doc.verificationCode,
            }
          : row,
      );
      return [created, ...updated];
    });
    if (created.doc.docType === "handover_minute") {
      setActiveBbbgKeyIds((prev) => {
        const next = new Set(prev);
        for (const kid of created.doc.licenseKeyIds) next.add(kid);
        return next;
      });
    }
    setSelectedId(created.doc.id);
  }

  function handleRevoked(updated: HandoverDocumentListItem) {
    setDocs((prev) => prev.map((r) => (r.doc.id === updated.doc.id ? updated : r)));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Biên bản &amp; Giấy xác nhận (Nghị định 30)</span>
          <InfoTooltip content="Phát hành Biên bản bàn giao (BBBG-CIC) 2 bên ký và Giấy xác nhận bản quyền đấu thầu (GXN-CIC) đóng băng dữ liệu pháp lý, hỗ trợ xuất Word (.docx), in PDF A4 và xác thực QR công khai." />
        </h1>
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              setReplaceTarget(null);
              setCreateOpen(true);
            }}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <FilePlus2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Lập văn bản NĐ 30</span>
          </button>
        ) : null}
      </div>

      {/* Master - Detail Grid */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column: Search, Filters & Document List */}
        <div className="space-y-3 lg:col-span-5 print:hidden">
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm số văn bản, khách hàng, MST, hợp đồng..."
                className="input-cic pl-9"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Lọc theo loại văn bản"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as HandoverDocType | "all")}
                className="input-cic"
              >
                <option value="all">Mọi loại văn bản</option>
                <option value="handover_minute">Biên bản (BBBG-CIC)</option>
                <option value="usage_certificate">Giấy xác nhận (GXN-CIC)</option>
              </select>
              <select
                aria-label="Lọc theo trạng thái văn bản"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as HandoverDocStatus | "all")
                }
                className="input-cic"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="issued">Đã phát hành</option>
                <option value="revoked">Đã thu hồi</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredDocs.length === 0 ? (
              <div className="px-4 py-10 text-center text-[13px] text-slate-500">
                Không có văn bản nào khớp bộ lọc.
              </div>
            ) : (
              filteredDocs.map((item) => {
                const isSelected = selectedItem?.doc.id === item.doc.id;
                const isRevoked = item.doc.docStatus === "revoked";
                return (
                  <div
                    key={item.doc.id}
                    onClick={() => setSelectedId(item.doc.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedId(item.doc.id);
                    }}
                    className={`cursor-pointer p-3.5 transition-colors ${
                      isSelected
                        ? "border-l-2 border-l-brand-500 bg-brand-50/40"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13.5px] font-bold tabular-nums ${
                          isRevoked ? "text-slate-500 line-through" : "text-slate-900"
                        }`}
                      >
                        {item.doc.docNumber}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASS[item.doc.docStatus]}`}
                      >
                        {DOC_STATUS_LABELS[item.doc.docStatus]}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[12.5px] font-medium text-slate-800">
                      {item.doc.customerSnapshot.companyName}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-slate-500 tabular-nums">
                      {DOC_TYPE_LABELS[item.doc.docType]} · {formatDate(item.doc.issueDate)}
                    </div>
                    {isRevoked && item.doc.revokedReason ? (
                      <div className="mt-1.5 rounded-lg bg-rose-50/70 px-2.5 py-1.5 text-[11.5px] text-rose-700">
                        Lý do nội bộ: {item.doc.revokedReason}
                      </div>
                    ) : null}
                    {isRevoked && canManage && !item.replacementDocNumber ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplaceTarget(item);
                          setCreateOpen(true);
                        }}
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                        <span>Lập bản thay thế</span>
                      </button>
                    ) : null}
                    {item.replacementDocNumber ? (
                      <div className="mt-1 text-[11.5px] font-medium text-emerald-700">
                        Đã thay thế bởi: {item.replacementDocNumber}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Toolbar & Live Decree 30 A4 Sheet Preview */}
        <div className="space-y-3 lg:col-span-7">
          {selectedItem ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 print:hidden">
                <div className="text-[12.5px] font-semibold text-slate-700 tabular-nums">
                  Xem trước A4 chuẩn NĐ 30 · {selectedItem.doc.docNumber}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/verify/${encodeURIComponent(selectedItem.doc.verificationCode)}`}
                    target="_blank"
                    className="btn-secondary-cic h-8 px-3 text-[12px]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                    <span>Trang QR</span>
                  </Link>
                  {canManage && selectedItem.doc.docStatus === "issued" ? (
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(selectedItem)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[12px] font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Thu hồi</span>
                    </button>
                  ) : null}
                  <a
                    href={`/api/admin/handover-docs/${selectedItem.doc.id}/docx`}
                    className="btn-secondary-cic h-8 px-3 text-[12px]"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                    <span>Tải Word (.docx)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-primary-cic h-8 px-3 text-[12px]"
                  >
                    <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>In / Lưu PDF A4</span>
                  </button>
                </div>
              </div>

              <Nd30A4Preview doc={selectedItem.doc} />
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center text-[13px] text-slate-500">
              Chọn một văn bản bên trái để xem trước bản in A4 chuẩn Nghị định 30/2020/NĐ-CP.
            </div>
          )}
        </div>
      </div>

      <CreateHandoverDocDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        customers={customers}
        contracts={contracts}
        customerKeys={customerKeys}
        activeBbbgKeyIds={activeBbbgKeyIds}
        revokedDocs={revokedDocs}
        initialReplaceDoc={replaceTarget}
        nextBbbgPreview={nextBbbgPreview}
        nextGxnPreview={nextGxnPreview}
        onCreated={handleCreated}
      />

      <RevokeHandoverDocDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        target={revokeTarget}
        onRevoked={handleRevoked}
      />
    </div>
  );
}

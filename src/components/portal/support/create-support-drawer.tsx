"use client";

import * as React from "react";
import { AlertTriangle, Info, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import {
  SUPPORT_REQUEST_TYPE_LABELS,
  type PortalSelectableKeyOption,
  type SupportRequestListItem,
  type SupportRequestType,
} from "@/features/support-requests/schema";

interface CreateSupportDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  selectableKeys: PortalSelectableKeyOption[];
  defaultType?: SupportRequestType;
  defaultKeyId?: string | null;
  onCreated: (item: SupportRequestListItem) => void;
  onOpenExistingTicket: (ticketId: string) => void;
}

function buildAutoOldPc(key: PortalSelectableKeyOption | undefined): string {
  if (!key) return "";
  const parts: string[] = [];
  if (key.pcName) parts.push(key.pcName);
  if (key.macAddress) parts.push(`MAC: ${key.macAddress}`);
  if (key.endUserName) parts.push(key.endUserName);
  return parts.join(" · ");
}

export function CreateSupportDrawer({
  open,
  onOpenChange,
  customerId,
  selectableKeys,
  defaultType = "deactivate_transfer",
  defaultKeyId = null,
  onCreated,
  onOpenExistingTicket,
}: CreateSupportDrawerProps) {
  const [requestType, setRequestType] =
    React.useState<SupportRequestType>(defaultType);
  const [licenseKeyId, setLicenseKeyId] = React.useState<string>(defaultKeyId ?? "");
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [oldPcInfo, setOldPcInfo] = React.useState("");
  const [newPcInfo, setNewPcInfo] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [duplicateConflict, setDuplicateConflict] = React.useState<{
    id: string;
    code: string;
    message: string;
  } | null>(null);

  const selectedKey = React.useMemo(
    () => selectableKeys.find((k) => k.id === licenseKeyId),
    [selectableKeys, licenseKeyId],
  );

  React.useEffect(() => {
    if (!open) return;
    setRequestType(defaultType);
    const initialKey = defaultKeyId ?? "";
    setLicenseKeyId(initialKey);
    const matched = selectableKeys.find((k) => k.id === initialKey);
    setOldPcInfo(
      defaultType === "deactivate_transfer" ? buildAutoOldPc(matched) : "",
    );
    setNewPcInfo("");
    setSubject(
      matched
        ? defaultType === "renewal_quote"
          ? `Yêu cầu báo giá gia hạn ${matched.productName} (${matched.keyCode})`
          : defaultType === "deactivate_transfer"
            ? `Hỗ trợ đổi máy / hủy kích hoạt ${matched.productName} (${matched.keyCode})`
            : ""
        : "",
    );
    setDescription("");
    setDuplicateConflict(null);
  }, [open, defaultType, defaultKeyId, selectableKeys]);

  function handleSelectKey(nextId: string) {
    setLicenseKeyId(nextId);
    setDuplicateConflict(null);
    const matched = selectableKeys.find((k) => k.id === nextId);
    if (requestType === "deactivate_transfer") {
      setOldPcInfo(buildAutoOldPc(matched));
    }
  }

  function handleChangeType(nextType: SupportRequestType) {
    setRequestType(nextType);
    setDuplicateConflict(null);
    if (nextType === "deactivate_transfer" && selectedKey && !oldPcInfo) {
      setOldPcInfo(buildAutoOldPc(selectedKey));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setDuplicateConflict(null);
    try {
      const res = await portalMutationFetch("/api/portal/support", customerId, {
        method: "POST",
        body: JSON.stringify({
          requestType,
          licenseKeyId: licenseKeyId || null,
          subject: subject.trim(),
          description: description.trim(),
          oldPcInfo:
            requestType === "deactivate_transfer" ? oldPcInfo.trim() || null : null,
          newPcInfo:
            requestType === "deactivate_transfer" ? newPcInfo.trim() || null : null,
        }),
      });
      const json = (await res.json()) as {
        data?: SupportRequestListItem;
        error?: string;
        existingTicketId?: string;
        existingTicketCode?: string;
      };
      if (res.status === 409 && json.existingTicketId && json.existingTicketCode) {
        setDuplicateConflict({
          id: json.existingTicketId,
          code: json.existingTicketCode,
          message:
            json.error ??
            `Bản quyền này đã có yêu cầu ${json.existingTicketCode} đang mở.`,
        });
        return;
      }
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể gửi yêu cầu hỗ trợ.");
        }
        return;
      }
      onCreated(json.data);
      toast.success(`Đã gửi yêu cầu hỗ trợ ${json.data.ticket.ticketCode}.`);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi gửi yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Gửi Yêu cầu Hỗ trợ tới CIC"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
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
            form="create-portal-support-form"
            disabled={submitting}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Gửi yêu cầu</span>
          </button>
        </div>
      }
    >
      <form
        id="create-portal-support-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {duplicateConflict ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[12.5px] text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-2">
                <div className="font-semibold">{duplicateConflict.message}</div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenExistingTicket(duplicateConflict.id);
                  }}
                  className="btn-secondary-cic h-8 bg-white px-3 text-[12px] font-semibold text-brand-700"
                >
                  Xem yêu cầu đang mở ({duplicateConflict.code})
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Loại yêu cầu *
            </label>
            <select
              value={requestType}
              onChange={(e) =>
                handleChangeType(e.target.value as SupportRequestType)
              }
              className="input-cic"
            >
              {(Object.keys(SUPPORT_REQUEST_TYPE_LABELS) as SupportRequestType[]).map(
                (t) => (
                  <option key={t} value={t}>
                    {SUPPORT_REQUEST_TYPE_LABELS[t]}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Bản quyền CIC liên quan
            </label>
            <select
              value={licenseKeyId}
              onChange={(e) => handleSelectKey(e.target.value)}
              className="input-cic"
            >
              <option value="">— Không gắn mã Key cụ thể —</option>
              {selectableKeys.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.keyCode} · {k.productName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {requestType === "deactivate_transfer" && selectedKey?.deactivationNote ? (
          <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/80 p-3 text-[12.5px] text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" strokeWidth={1.75} />
            <div>
              <div className="font-semibold">
                Lưu ý nhả bản quyền trước khi đổi máy ({selectedKey.productName})
              </div>
              <div className="mt-0.5 leading-relaxed">{selectedKey.deactivationNote}</div>
            </div>
          </div>
        ) : null}

        {requestType === "deactivate_transfer" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Thông tin máy tính cũ
              </label>
              <input
                type="text"
                value={oldPcInfo}
                onChange={(e) => setOldPcInfo(e.target.value)}
                placeholder="VD: PC-KTS-04 · MAC: AA-BB-..."
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Thông tin máy mới / Lý do đổi máy
              </label>
              <input
                type="text"
                value={newPcInfo}
                onChange={(e) => setNewPcInfo(e.target.value)}
                placeholder="VD: PC-KTS-09 (Thay ổ cứng / Cài lại Win)"
                className="input-cic"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Tiêu đề yêu cầu *
          </label>
          <input
            type="text"
            required
            minLength={5}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Nhập tóm tắt vấn đề cần CIC hỗ trợ..."
            className="input-cic"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Mô tả chi tiết *
          </label>
          <textarea
            rows={5}
            required
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả lỗi kích hoạt, tình trạng máy tính cũ hoặc nhu cầu gia hạn / bổ sung số lượng..."
            className="input-cic min-h-[110px] py-2"
          />
        </div>
      </form>
    </SlideOverPanel>
  );
}

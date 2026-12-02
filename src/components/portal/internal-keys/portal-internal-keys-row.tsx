"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import {
  USAGE_STATUS_LABELS,
  type LicenseUsageStatus,
} from "@/features/license-keys/schema";
import type {
  InternalKeyMutationResult,
  PortalInternalKeyItem,
} from "@/features/portal-internal-keys/schema";
import {
  formatInternalDate,
  PORTAL_LEGAL_STATUS_BADGE,
  PORTAL_LEGAL_STATUS_LABELS,
  resolvePortalLegalStatus,
} from "./portal-internal-keys-helpers";

interface PortalInternalKeysRowProps {
  item: PortalInternalKeyItem;
  customerId: string;
  inlineMode: boolean;
  onUpdated: (item: PortalInternalKeyItem) => void;
  onEdit: (item: PortalInternalKeyItem) => void;
  onDelete: (item: PortalInternalKeyItem) => void;
}

export function PortalInternalKeysRow({
  item,
  customerId,
  inlineMode,
  onUpdated,
  onEdit,
  onDelete,
}: PortalInternalKeysRowProps) {
  const [usageStatus, setUsageStatus] = React.useState<LicenseUsageStatus>(
    item.usageStatus,
  );
  const [pcName, setPcName] = React.useState(item.pcName ?? "");
  const [macAddress, setMacAddress] = React.useState(item.macAddress ?? "");
  const [endUserName, setEndUserName] = React.useState(item.endUserName ?? "");
  const [department, setDepartment] = React.useState(item.department ?? "");
  const [saving, setSaving] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);

  React.useEffect(() => {
    setUsageStatus(item.usageStatus);
    setPcName(item.pcName ?? "");
    setMacAddress(item.macAddress ?? "");
    setEndUserName(item.endUserName ?? "");
    setDepartment(item.department ?? "");
  }, [item]);

  const isDirty =
    usageStatus !== item.usageStatus ||
    pcName !== (item.pcName ?? "") ||
    macAddress !== (item.macAddress ?? "") ||
    endUserName !== (item.endUserName ?? "") ||
    department !== (item.department ?? "");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(item.keyCode);
      toast.success("Đã sao chép mã Key.");
    } catch {
      toast.error("Không thể sao chép tự động.");
    }
  }

  async function handleSaveInline() {
    if (saving || !isDirty) return;
    setSaving(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/internal-keys/${item.id}`,
        customerId,
        {
          method: "PATCH",
          body: JSON.stringify({
            usageStatus,
            pcName: pcName.trim() || null,
            macAddress: macAddress.trim() || null,
            endUserName: endUserName.trim() || null,
            department: department.trim() || null,
          }),
        },
      );
      const json = (await res.json()) as {
        data?: InternalKeyMutationResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể lưu dòng này.");
        }
        return;
      }
      onUpdated(json.data.item);
      if (json.data.softDuplicateWarning) {
        toast.warning(json.data.softDuplicateWarning);
      }
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu nhanh.");
    } finally {
      setSaving(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleSaveInline();
    }
  }

  const legal = resolvePortalLegalStatus(item.effectiveStatus);

  return (
    <tr className={isDirty && inlineMode ? "bg-brand-50/40" : "hover:bg-slate-50/70"}>
      <td className="cic-grid-cell">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-900">
            {item.customProductName}
          </span>
          {item.hasSoftDuplicateWarning ? (
            <span
              title="Trùng mềm (Mã Key + Tên máy) với bản ghi khác — hệ thống vẫn hỗ trợ Volume Key / MAK"
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
            >
              <AlertTriangle className="h-3 w-3" />
              <span>Trùng mềm</span>
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500">
          <span className="font-medium text-slate-700 tabular-nums">{item.keyCode}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Sao chép mã Key"
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
          >
            <Copy className="h-3 w-3" strokeWidth={1.75} />
          </button>
          {item.customVendorName ? <span>· {item.customVendorName}</span> : null}
        </div>
      </td>

      <td className="cic-grid-cell">
        <div className="text-[12.5px] font-medium text-slate-800 tabular-nums">
          {formatInternalDate(item.expiredAt)}
        </div>
        <span
          className={`mt-1 inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${PORTAL_LEGAL_STATUS_BADGE[legal]}`}
        >
          {PORTAL_LEGAL_STATUS_LABELS[legal]}
        </span>
      </td>

      <td className="cic-grid-cell w-[142px]">
        {inlineMode ? (
          <select
            aria-label={`Trạng thái máy của ${item.keyCode}`}
            value={usageStatus}
            onChange={(e) => setUsageStatus(e.target.value as LicenseUsageStatus)}
            onKeyDown={handleKeyDown}
            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="unused">Chưa gán máy</option>
            <option value="in_use">Đã gán máy</option>
            <option value="maintenance">Bảo trì / Đổi máy</option>
          </select>
        ) : (
          <span className="text-[12px] font-medium text-slate-600">
            {USAGE_STATUS_LABELS[item.usageStatus]}
          </span>
        )}
      </td>

      <td className="cic-grid-cell w-[132px]">
        {inlineMode ? (
          <input
            type="text"
            value={pcName}
            onChange={(e) => setPcName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="PC-KT-08"
            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        ) : (
          <span className="text-[12.5px] font-medium text-slate-800">
            {item.pcName ?? <span className="text-slate-400">—</span>}
          </span>
        )}
      </td>

      <td className="cic-grid-cell w-[160px]">
        {inlineMode ? (
          <input
            type="text"
            value={macAddress}
            onChange={(e) => setMacAddress(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="AA-BB-CC-DD-EE-FF"
            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-900 tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        ) : (
          <span className="text-[12px] text-slate-600 tabular-nums">
            {item.macAddress ?? <span className="text-slate-400">—</span>}
          </span>
        )}
      </td>

      <td className="cic-grid-cell w-[180px]">
        {inlineMode ? (
          <div className="space-y-1">
            <input
              type="text"
              value={endUserName}
              onChange={(e) => setEndUserName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Họ tên người dùng"
              className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-900 focus:border-brand-500 focus:outline-none"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Phòng ban"
              className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11.5px] text-slate-700 focus:border-brand-500 focus:outline-none"
            />
          </div>
        ) : item.endUserName || item.department ? (
          <div>
            <div className="text-[12.5px] font-medium text-slate-800">
              {item.endUserName ?? "—"}
            </div>
            {item.department ? (
              <div className="text-[11.5px] text-slate-500">{item.department}</div>
            ) : null}
          </div>
        ) : (
          <span className="text-[12px] text-slate-400">Chưa gán</span>
        )}
      </td>

      <td className="cic-grid-cell w-[112px] text-right">
        <div className="inline-flex items-center justify-end gap-1">
          {inlineMode && isDirty ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveInline()}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-brand-600 px-2 text-[11.5px] font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Save className="h-3 w-3" />
              )}
              <span>Lưu</span>
            </button>
          ) : justSaved ? (
            <span className="inline-flex whitespace-nowrap items-center gap-0.5 text-[11.5px] font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" />
              <span>Đã lưu</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => onEdit(item)}
            title="Chỉnh sửa đầy đủ"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            title="Xóa bản ghi"
            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </td>
    </tr>
  );
}

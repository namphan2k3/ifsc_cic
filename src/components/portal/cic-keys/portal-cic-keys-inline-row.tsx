"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  Eye,
  Headphones,
  Link2,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { portalHref } from "@/lib/portal-href";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import {
  USAGE_STATUS_LABELS,
  type LicenseUsageStatus,
} from "@/features/license-keys/schema";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";
import {
  formatPortalDate,
  PORTAL_LEGAL_STATUS_BADGE,
  PORTAL_LEGAL_STATUS_LABELS,
  resolvePortalLegalStatus,
} from "./portal-cic-keys-helpers";

interface PortalCicKeysInlineRowProps {
  item: PortalCicKeyItem;
  customerId: string;
  inlineMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  useShortPortalPaths: boolean;
  onUpdated: (item: PortalCicKeyItem) => void;
  onOpenDetail: (item: PortalCicKeyItem) => void;
  onOpenCheckinLink: (item: PortalCicKeyItem) => void;
}

export function PortalCicKeysInlineRow({
  item,
  customerId,
  inlineMode,
  selected,
  onToggleSelect,
  useShortPortalPaths,
  onUpdated,
  onOpenDetail,
  onOpenCheckinLink,
}: PortalCicKeysInlineRowProps) {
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
    if (item.isRevokedLocked) return;
    try {
      await navigator.clipboard.writeText(item.keyCode);
      toast.success("Đã sao chép mã License Key.");
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  }

  async function handleSaveInline() {
    if (item.isRevokedLocked || saving || !isDirty) return;
    setSaving(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/cic-keys/${item.id}`,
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
        data?: PortalCicKeyItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể lưu dòng này.");
        }
        return;
      }
      onUpdated(json.data);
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

  const canInlineEdit = inlineMode && !item.isRevokedLocked;

  return (
    <tr className={isDirty && canInlineEdit ? "bg-brand-50/40" : "hover:bg-slate-50/70"}>
      {/* Column 0: Batch Select */}
      <td className="cic-grid-cell w-9">
        <input
          type="checkbox"
          aria-label={`Chọn ${item.keyCode}`}
          disabled={item.isRevokedLocked}
          checked={selected}
          onChange={() => onToggleSelect(item.id)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-40"
        />
      </td>
      {/* Column 1: Locked CIC Key & Product */}
      <td className="cic-grid-cell">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-semibold ${
              item.isRevokedLocked ? "text-slate-400" : "text-slate-900"
            }`}
          >
            {item.keyCode}
          </span>
          {item.isRevokedLocked ? (
            <Lock className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
          ) : (
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Sao chép mã Key"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500">
          <span className="max-w-[200px] truncate">{item.productName}</span>
          {item.contractCode ? <span>· {item.contractCode}</span> : null}
          {!item.isRevokedLocked && item.installerUrl ? (
            <a
              href={item.installerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:underline"
            >
              <Download className="h-3 w-3" strokeWidth={1.75} />
              <span>Bộ cài</span>
            </a>
          ) : null}
        </div>
      </td>

      {/* Column 2: Locked Expiry & Legal Validity Status (`BD-16`) */}
      <td className="cic-grid-cell">
        <div className="text-[12.5px] font-medium text-slate-800">
          {formatPortalDate(item.expiredAt)}
        </div>
        {(() => {
          const legal = resolvePortalLegalStatus(item.effectiveStatus);
          return (
            <span
              className={`mt-1 inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${PORTAL_LEGAL_STATUS_BADGE[legal]}`}
            >
              {PORTAL_LEGAL_STATUS_LABELS[legal]}
            </span>
          );
        })()}
      </td>

      {/* Column 3: Usage Status */}
      <td className="cic-grid-cell w-[142px]">
        {canInlineEdit ? (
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
            {item.isRevokedLocked ? "Đã khóa" : USAGE_STATUS_LABELS[item.usageStatus]}
          </span>
        )}
      </td>

      {/* Column 4: PC Name */}
      <td className="cic-grid-cell w-[132px]">
        {canInlineEdit ? (
          <input
            type="text"
            aria-label={`Tên máy PC của ${item.keyCode}`}
            value={pcName}
            onChange={(e) => setPcName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="PC-KTS-01"
            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        ) : (
          <span className="text-[12.5px] font-medium text-slate-800">
            {item.pcName ?? <span className="text-slate-400">—</span>}
          </span>
        )}
      </td>

      {/* Column 5: MAC Address */}
      <td className="cic-grid-cell w-[166px]">
        {canInlineEdit ? (
          <input
            type="text"
            aria-label={`Địa chỉ MAC của ${item.keyCode}`}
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

      {/* Column 6: End User & Department */}
      <td className="cic-grid-cell w-[190px]">
        {canInlineEdit ? (
          <div className="space-y-1">
            <input
              type="text"
              aria-label={`Người sử dụng của ${item.keyCode}`}
              value={endUserName}
              onChange={(e) => setEndUserName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Họ tên người dùng"
              className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <input
              type="text"
              aria-label={`Phòng ban của ${item.keyCode}`}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Phòng / Ban"
              className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11.5px] text-slate-600 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        ) : (
          <div>
            <div className="text-[12.5px] font-medium text-slate-800">
              {item.endUserName ?? <span className="text-slate-400">Chưa gán</span>}
            </div>
            {item.department ? (
              <div className="text-[11.5px] text-slate-500">{item.department}</div>
            ) : null}
          </div>
        )}
      </td>

      {/* Column 7: Actions */}
      <td className="cic-grid-cell w-[112px] text-right">
        <div className="flex items-center justify-end gap-1">
          {canInlineEdit && isDirty ? (
            <button
              type="button"
              onClick={() => void handleSaveInline()}
              disabled={saving}
              className="btn-primary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
            >
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Save className="h-3 w-3" strokeWidth={1.75} />
              )}
              <span>Lưu</span>
            </button>
          ) : justSaved ? (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[11.5px] font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Đã lưu</span>
            </span>
          ) : null}

          {!item.isRevokedLocked ? (
            <>
              <button
                type="button"
                onClick={() => onOpenCheckinLink(item)}
                title={
                  item.hasActiveCheckinLink
                    ? "Đang có link chờ khai báo — bấm để quản lý / tạo lại / thu hồi"
                    : "Tạo liên kết cho kỹ sư tự khai báo máy"
                }
                aria-label="Tạo liên kết giao máy"
                className="relative rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
              >
                <Link2 className="h-4 w-4" strokeWidth={1.75} />
                {item.hasActiveCheckinLink ? (
                  <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ) : null}
              </button>
              <Link
                href={`${portalHref("/portal/support", useShortPortalPaths)}?new=1&type=deactivate_transfer&keyId=${item.id}`}
                title="Gửi yêu cầu Đổi máy / Hỗ trợ"
                aria-label="Gửi yêu cầu Đổi máy"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
              >
                <Headphones className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            title="Xem chi tiết & sửa đầy đủ"
            aria-label="Xem chi tiết bản quyền"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
          >
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </td>
    </tr>
  );
}

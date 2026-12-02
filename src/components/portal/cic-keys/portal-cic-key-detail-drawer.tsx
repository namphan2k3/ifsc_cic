"use client";

import * as React from "react";
import { BookOpen, Copy, Download, Info, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import { getExpiryModeLegalNote } from "@/lib/license-status";
import type { LicenseUsageStatus } from "@/features/license-keys/schema";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";
import {
  formatPortalDate,
  PORTAL_LEGAL_STATUS_BADGE,
  PORTAL_LEGAL_STATUS_LABELS,
  resolvePortalLegalStatus,
} from "./portal-cic-keys-helpers";

interface PortalCicKeyDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  target: PortalCicKeyItem | null;
  onUpdated: (item: PortalCicKeyItem) => void;
}

export function PortalCicKeyDetailDrawer({
  open,
  onOpenChange,
  customerId,
  target,
  onUpdated,
}: PortalCicKeyDetailDrawerProps) {
  const [usageStatus, setUsageStatus] = React.useState<LicenseUsageStatus>("unused");
  const [clearMachineInfo, setClearMachineInfo] = React.useState(false);
  const [pcName, setPcName] = React.useState("");
  const [macAddress, setMacAddress] = React.useState("");
  const [endUserName, setEndUserName] = React.useState("");
  const [endUserEmail, setEndUserEmail] = React.useState("");
  const [endUserPhone, setEndUserPhone] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [customerNote, setCustomerNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!target) return;
    setUsageStatus(target.usageStatus);
    setClearMachineInfo(false);
    setPcName(target.pcName ?? "");
    setMacAddress(target.macAddress ?? "");
    setEndUserName(target.endUserName ?? "");
    setEndUserEmail(target.endUserEmail ?? "");
    setEndUserPhone(target.endUserPhone ?? "");
    setDepartment(target.department ?? "");
    setCustomerNote(target.customerNote ?? "");
  }, [target]);

  if (!target) return null;

  async function handleCopy() {
    if (!target || target.isRevokedLocked) return;
    try {
      await navigator.clipboard.writeText(target.keyCode);
      toast.success("Đã sao chép mã License Key.");
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target || target.isRevokedLocked) return;

    setSaving(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/cic-keys/${target.id}`,
        customerId,
        {
          method: "PATCH",
          body: JSON.stringify({
            usageStatus,
            clearMachineInfo: usageStatus === "unused" ? clearMachineInfo : false,
            pcName: pcName.trim() || null,
            macAddress: macAddress.trim() || null,
            endUserName: endUserName.trim() || null,
            endUserEmail: endUserEmail.trim() || null,
            endUserPhone: endUserPhone.trim() || null,
            department: department.trim() || null,
            customerNote: customerNote.trim() || null,
          }),
        },
      );
      const json = (await res.json()) as {
        data?: PortalCicKeyItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể lưu phân bổ máy trạm.");
        }
        return;
      }
      onUpdated(json.data);
      toast.success("Đã lưu thông tin phân bổ máy trạm.");
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu dữ liệu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Chi tiết Bản quyền & Phân bổ máy"
      size="lg"
      footer={
        target.isRevokedLocked ? (
          <div className="flex w-full justify-end">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
              disabled={saving}
            >
              Hủy
            </button>
            <button
              type="submit"
              form="portal-cic-key-detail-form"
              disabled={saving}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>Lưu phân bổ máy</span>
            </button>
          </div>
        )
      }
    >
      <div className="space-y-4">
        {/* Read-only CIC Info */}
        <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 tabular-nums">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Thông tin bản quyền gốc do CIC cấp (Chỉ đọc)
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="break-all text-[15px] font-bold text-slate-900">
                  {target.keyCode}
                </span>
                {!target.isRevokedLocked ? (
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-600 hover:bg-brand-50"
                  >
                    <Copy className="mr-1 inline h-3 w-3" />
                    Sao chép
                  </button>
                ) : null}
              </div>
              <div className="mt-0.5 text-[12.5px] text-slate-600">
                {target.productName}
                {target.version ? ` · v${target.version}` : ""}
              </div>
            </div>
            {(() => {
              const legal = resolvePortalLegalStatus(target.effectiveStatus);
              return (
                <span
                  className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PORTAL_LEGAL_STATUS_BADGE[legal]}`}
                >
                  {PORTAL_LEGAL_STATUS_LABELS[legal]}
                </span>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3 text-[12px] sm:grid-cols-3">
            <div>
              <div className="text-slate-400">Hợp đồng</div>
              <div className="font-semibold text-slate-800">
                {target.contractCode ?? "Cấp lẻ"}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Ngày bàn giao</div>
              <div className="font-semibold text-slate-800">
                {formatPortalDate(target.issuedAt)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Ngày hết hạn</div>
              <div className="font-semibold text-slate-800">
                {formatPortalDate(target.expiredAt)}
              </div>
            </div>
          </div>

          <div className="text-[11.5px] leading-relaxed text-slate-500">
            {getExpiryModeLegalNote(target.expiryMode)}
          </div>

          {!target.isRevokedLocked && (target.installerUrl || target.guideUrl) ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
              {target.installerUrl ? (
                <a
                  href={target.installerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tải bộ cài gốc</span>
                </a>
              ) : null}
              {target.guideUrl ? (
                <a
                  href={target.guideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                  <span>Hướng dẫn kích hoạt</span>
                </a>
              ) : null}
            </div>
          ) : null}

          {target.deactivationNote ? (
            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-[12px] text-sky-800">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" strokeWidth={1.75} />
              <span>{target.deactivationNote}</span>
            </div>
          ) : null}
        </section>

        {target.isRevokedLocked ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-[13px] text-slate-600">
            Bản quyền này đã bị CIC thu hồi hiệu lực nên mã kích hoạt được ẩn một phần và khóa toàn bộ thao tác chỉnh sửa phân bổ máy.
          </div>
        ) : (
          <form
            id="portal-cic-key-detail-form"
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="text-[13px] font-bold text-slate-900">
              Thông tin phân bổ máy trạm nội bộ
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Trạng thái phân bổ
                </label>
                <select
                  aria-label="Trạng thái phân bổ máy"
                  value={usageStatus}
                  onChange={(e) =>
                    setUsageStatus(e.target.value as LicenseUsageStatus)
                  }
                  className="input-cic"
                >
                  <option value="unused">Chưa gán máy</option>
                  <option value="in_use">Đã gán máy</option>
                  <option value="maintenance">Bảo trì / Đổi máy</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Tên máy tính (PC Name)
                </label>
                <input
                  type="text"
                  value={pcName}
                  onChange={(e) => setPcName(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="VD: PC-KTS-04"
                  className="input-cic"
                />
              </div>
            </div>

            {usageStatus === "unused" ? (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[12px] text-amber-800">
                <input
                  type="checkbox"
                  checked={clearMachineInfo}
                  onChange={(e) => setClearMachineInfo(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Xóa trắng thông tin máy &amp; người dùng cũ khi trả về &ldquo;Chưa gán máy&rdquo;</span>
              </label>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Địa chỉ MAC / HostID
                </label>
                <input
                  type="text"
                  value={macAddress}
                  onChange={(e) => setMacAddress(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="AA-BB-CC-DD-EE-FF"
                  className="input-cic tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Phòng / Ban
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="VD: Phòng Kỹ thuật"
                  className="input-cic"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Người sử dụng
                </label>
                <input
                  type="text"
                  value={endUserName}
                  onChange={(e) => setEndUserName(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="Họ và tên"
                  className="input-cic"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Email người dùng
                </label>
                <input
                  type="email"
                  value={endUserEmail}
                  onChange={(e) => setEndUserEmail(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="ten@donvi.vn"
                  className="input-cic"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={endUserPhone}
                  onChange={(e) => setEndUserPhone(e.target.value)}
                  disabled={usageStatus === "unused" && clearMachineInfo}
                  placeholder="0903..."
                  className="input-cic tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Ghi chú nội bộ đơn vị
              </label>
              <textarea
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                disabled={usageStatus === "unused" && clearMachineInfo}
                placeholder="VD: Máy trạm thiết kế lưới điện..."
                className="input-cic h-auto min-h-[68px] py-2"
              />
            </div>
          </form>
        )}
      </div>
    </SlideOverPanel>
  );
}

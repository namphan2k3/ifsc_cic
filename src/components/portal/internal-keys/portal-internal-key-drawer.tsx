"use client";

import * as React from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import type { LicenseUsageStatus } from "@/features/license-keys/schema";
import type {
  InternalKeyMutationResult,
  PortalInternalKeyItem,
} from "@/features/portal-internal-keys/schema";
import { toDateInput } from "./portal-internal-keys-helpers";

interface PortalInternalKeyDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  target: PortalInternalKeyItem | null;
  onSaved: (item: PortalInternalKeyItem, isNew: boolean) => void;
}

export function PortalInternalKeyDrawer({
  open,
  onOpenChange,
  customerId,
  target,
  onSaved,
}: PortalInternalKeyDrawerProps) {
  const [customProductName, setCustomProductName] = React.useState("");
  const [customVendorName, setCustomVendorName] = React.useState("");
  const [customVendorContact, setCustomVendorContact] = React.useState("");
  const [keyCode, setKeyCode] = React.useState("");
  const [version, setVersion] = React.useState("");
  const [licenseTypeLabel, setLicenseTypeLabel] = React.useState("");
  const [issuedAt, setIssuedAt] = React.useState("");
  const [expiredAt, setExpiredAt] = React.useState("");
  const [usageStatus, setUsageStatus] = React.useState<LicenseUsageStatus>("unused");
  const [pcName, setPcName] = React.useState("");
  const [macAddress, setMacAddress] = React.useState("");
  const [endUserName, setEndUserName] = React.useState("");
  const [endUserEmail, setEndUserEmail] = React.useState("");
  const [endUserPhone, setEndUserPhone] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [customerNote, setCustomerNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (target) {
      setCustomProductName(target.customProductName);
      setCustomVendorName(target.customVendorName ?? "");
      setCustomVendorContact(target.customVendorContact ?? "");
      setKeyCode(target.keyCode);
      setVersion(target.version ?? "");
      setLicenseTypeLabel(target.licenseTypeLabel ?? "");
      setIssuedAt(toDateInput(target.issuedAt));
      setExpiredAt(toDateInput(target.expiredAt));
      setUsageStatus(target.usageStatus);
      setPcName(target.pcName ?? "");
      setMacAddress(target.macAddress ?? "");
      setEndUserName(target.endUserName ?? "");
      setEndUserEmail(target.endUserEmail ?? "");
      setEndUserPhone(target.endUserPhone ?? "");
      setDepartment(target.department ?? "");
      setCustomerNote(target.customerNote ?? "");
    } else {
      setCustomProductName("");
      setCustomVendorName("");
      setCustomVendorContact("");
      setKeyCode("");
      setVersion("");
      setLicenseTypeLabel("");
      setIssuedAt("");
      setExpiredAt("");
      setUsageStatus("unused");
      setPcName("");
      setMacAddress("");
      setEndUserName("");
      setEndUserEmail("");
      setEndUserPhone("");
      setDepartment("");
      setCustomerNote("");
    }
  }, [open, target]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        customProductName: customProductName.trim(),
        customVendorName: customVendorName.trim() || null,
        customVendorContact: customVendorContact.trim() || null,
        keyCode: keyCode.trim(),
        version: version.trim() || null,
        licenseTypeLabel: licenseTypeLabel.trim() || null,
        issuedAt: issuedAt || null,
        expiredAt: expiredAt || null,
        usageStatus,
        pcName: pcName.trim() || null,
        macAddress: macAddress.trim() || null,
        endUserName: endUserName.trim() || null,
        endUserEmail: endUserEmail.trim() || null,
        endUserPhone: endUserPhone.trim() || null,
        department: department.trim() || null,
        customerNote: customerNote.trim() || null,
      };

      const url = target
        ? `/api/portal/internal-keys/${target.id}`
        : "/api/portal/internal-keys";
      const method = target ? "PATCH" : "POST";

      const res = await portalMutationFetch(url, customerId, {
        method,
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: InternalKeyMutationResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể lưu phần mềm tự quản lý.");
        }
        return;
      }

      onSaved(json.data.item, !target);
      if (json.data.softDuplicateWarning) {
        toast.warning(json.data.softDuplicateWarning);
      } else {
        toast.success(
          target
            ? "Đã cập nhật phần mềm tự quản lý."
            : "Đã thêm phần mềm tự quản lý mới.",
        );
      }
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
      title={target ? "Cập nhật Phần mềm tự quản lý" : "Thêm Phần mềm tự quản lý"}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="btn-secondary-cic"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="portal-internal-key-form"
            disabled={saving}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" strokeWidth={1.75} />
            )}
            <span>{target ? "Lưu thay đổi" : "Thêm mới"}</span>
          </button>
        </div>
      }
    >
      <form
        id="portal-internal-key-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
            <span>Thông tin bản quyền mua ngoài CIC</span>
            <InfoTooltip content="Cho phép nhập trùng Mã Key trên nhiều máy khác nhau (hỗ trợ Volume Key / MAK). Nếu trùng cả Mã Key và Tên máy, hệ thống vẫn cho lưu kèm cảnh báo nhẹ." />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên phần mềm *
              </label>
              <input
                type="text"
                required
                value={customProductName}
                onChange={(e) => setCustomProductName(e.target.value)}
                placeholder="VD: Microsoft 365 Business Standard"
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Mã Key / Tài khoản *
              </label>
              <input
                type="text"
                required
                value={keyCode}
                onChange={(e) => setKeyCode(e.target.value)}
                placeholder="VD: M365-MAK-EVN-2026"
                className="input-cic tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Nhà cung cấp / Hãng
              </label>
              <input
                type="text"
                value={customVendorName}
                onChange={(e) => setCustomVendorName(e.target.value)}
                placeholder="VD: Autodesk Inc., Microsoft..."
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Đầu mối liên hệ NCC
              </label>
              <input
                type="text"
                value={customVendorContact}
                onChange={(e) => setCustomVendorContact(e.target.value)}
                placeholder="Tên đại lý, email hoặc SĐT hỗ trợ"
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Phiên bản
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="VD: 2025, 2026..."
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kiểu bản quyền
              </label>
              <input
                type="text"
                value={licenseTypeLabel}
                onChange={(e) => setLicenseTypeLabel(e.target.value)}
                placeholder="VD: Volume / MAK, Standalone..."
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Ngày mua / cấp
              </label>
              <input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="input-cic tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Ngày hết hạn</span>
                <InfoTooltip content="Để trống nếu là bản quyền vĩnh viễn." />
              </label>
              <input
                type="date"
                value={expiredAt}
                onChange={(e) => setExpiredAt(e.target.value)}
                className="input-cic tabular-nums"
              />
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[13px] font-bold text-slate-900">
            Phân bổ máy trạm &amp; Người dùng nội bộ
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Trạng thái máy
              </label>
              <select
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
                Tên máy PC
              </label>
              <input
                type="text"
                value={pcName}
                onChange={(e) => setPcName(e.target.value)}
                placeholder="VD: PC-KT-08"
                className="input-cic"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Địa chỉ MAC / HostID
              </label>
              <input
                type="text"
                value={macAddress}
                onChange={(e) => setMacAddress(e.target.value)}
                placeholder="VD: AA-BB-CC-DD-EE-FF"
                className="input-cic tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Người dùng
              </label>
              <input
                type="text"
                value={endUserName}
                onChange={(e) => setEndUserName(e.target.value)}
                placeholder="Họ và tên nhân viên"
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
                placeholder="user@donvi.vn"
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
                placeholder="0909 123 456"
                className="input-cic tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Phòng ban
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="VD: Phòng Kỹ thuật, Phòng Hành chính..."
                className="input-cic"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Ghi chú nội bộ
              </label>
              <textarea
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Số hóa đơn mua ngoài, vị trí phòng làm việc..."
                className="input-cic min-h-[64px] py-2"
              />
            </div>
          </div>
        </section>
      </form>
    </SlideOverPanel>
  );
}

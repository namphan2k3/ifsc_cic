"use client";

import * as React from "react";
import {
  Ban,
  History,
  Loader2,
  Monitor,
  Save,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  USAGE_STATUS_LABELS,
  VENDOR_STATUS_LABELS,
  type LicenseKeyListItem,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import { formatKeyDate, toDateInputValue } from "./customer-keys-helpers";
import { RevokeKeyDialog } from "./revoke-key-dialog";

interface CustomerKeyDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: LicenseKeyListItem | null;
  canManage: boolean;
  onUpdated: (updated: LicenseKeyListItem) => void;
  onRevoked: (updated: LicenseKeyListItem, returnedToPool: boolean) => void;
}

export function CustomerKeyDetailDrawer({
  open,
  onOpenChange,
  target,
  canManage,
  onUpdated,
  onRevoked,
}: CustomerKeyDetailDrawerProps) {
  const [activeTab, setActiveTab] = React.useState<"info" | "history">("info");
  const [vendorStatus, setVendorStatus] = React.useState<LicenseVendorStatus>("initialized");
  const [issuedAt, setIssuedAt] = React.useState("");
  const [expiredAt, setExpiredAt] = React.useState("");
  const [warrantyInfo, setWarrantyInfo] = React.useState("");
  const [adminNote, setAdminNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open || !target) return;
    setActiveTab("info");
    setVendorStatus(target.key.vendorStatus);
    setIssuedAt(toDateInputValue(target.key.issuedAt));
    setExpiredAt(toDateInputValue(target.key.expiredAt));
    setWarrantyInfo(target.key.warrantyInfo ?? "");
    setAdminNote(target.key.adminNote ?? "");
    setErrorMessage(null);
  }, [open, target]);

  const isRevoked = target?.key.vendorStatus === "revoked";
  const canEditFields = canManage && !isRevoked;

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!target || !canEditFields) return;
    setErrorMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customer-keys/${target.key.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorStatus: vendorStatus === "revoked" ? undefined : vendorStatus,
          issuedAt: issuedAt || null,
          expiredAt: expiredAt || null,
          warrantyInfo: warrantyInfo.trim() || null,
          adminNote: adminNote.trim() || null,
        }),
      });
      const json = (await res.json()) as { data?: LicenseKeyListItem; error?: string };
      if (!res.ok || !json.data) {
        setErrorMessage(json.error ?? "Không thể lưu thay đổi.");
        return;
      }
      onUpdated(json.data);
      toast.success("Đã cập nhật thông tin bản quyền.");
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối khi cập nhật thông tin Key.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SlideOverPanel
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        title={target ? target.key.keyCode : "Chi tiết bản quyền"}
        description={
          target
            ? `${target.companyName} · ${target.contractCode ?? "Cấp lẻ / Demo"}`
            : undefined
        }
        footer={
          activeTab === "info" ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              {canEditFields ? (
                <button
                  type="button"
                  onClick={() => setRevokeOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50"
                >
                  <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Thu hồi Key...</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="btn-secondary-cic"
                  disabled={saving}
                >
                  Đóng
                </button>
                {canEditFields ? (
                  <button
                    type="submit"
                    form="customer-key-detail-form"
                    className="btn-primary-cic inline-flex items-center gap-1.5"
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>Lưu thay đổi</span>
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
          )
        }
      >
        {/* 2-Tab Navigation */}
        <div className="mb-4 flex gap-5 overflow-x-auto whitespace-nowrap border-b border-slate-200 text-[13px] font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`pb-2.5 transition-colors ${
              activeTab === "info"
                ? "border-b-2 border-brand-500 text-brand-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Thông tin &amp; Phân bổ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`pb-2.5 transition-colors ${
              activeTab === "history"
                ? "border-b-2 border-brand-500 text-brand-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Lịch sử kiểm tra hãng
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700"
          >
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {target && activeTab === "info" ? (
          <form id="customer-key-detail-form" onSubmit={handleSave} className="space-y-4">
            {/* Key Overview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Sản phẩm</span>
                <span className="text-right font-semibold text-slate-900">
                  {target.productName}
                  {target.key.version ? ` (v${target.key.version})` : ""}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kiểu / Chuyển giao</span>
                <span className="text-right text-slate-700">
                  {target.key.licenseTypeLabel ?? "—"} · {target.key.deliveryMethod ?? "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nguồn Key</span>
                <span className="text-slate-700">
                  {target.sourcePoolId ? "Xuất FIFO từ Kho dữ liệu Keys" : "Nhập cấp trực tiếp"}
                </span>
              </div>
            </div>

            {/* Editable Admin Fields */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detail-vendor-status"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                >
                  Trạng thái bản quyền
                </label>
                {isRevoked ? (
                  <div className="input-cic flex items-center text-slate-500">
                    {VENDOR_STATUS_LABELS.revoked}
                  </div>
                ) : (
                  <select
                    id="detail-vendor-status"
                    disabled={!canEditFields}
                    value={vendorStatus}
                    onChange={(e) =>
                      setVendorStatus(e.target.value as LicenseVendorStatus)
                    }
                    className="input-cic"
                  >
                    <option value="initialized">Chờ kích hoạt hãng</option>
                    <option value="activated">Đang hiệu lực</option>
                    <option value="expiring_soon">Sắp hết hạn</option>
                    <option value="expired">Đã hết hạn</option>
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="detail-warranty"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                >
                  Chế độ bảo hành
                </label>
                <input
                  id="detail-warranty"
                  type="text"
                  disabled={!canEditFields}
                  value={warrantyInfo}
                  onChange={(e) => setWarrantyInfo(e.target.value)}
                  className="input-cic"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-issued-at"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                >
                  Ngày bàn giao
                </label>
                <input
                  id="detail-issued-at"
                  type="date"
                  disabled={!canEditFields}
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  className="input-cic tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-expired-at"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                >
                  Ngày hết hạn
                </label>
                <input
                  id="detail-expired-at"
                  type="date"
                  disabled={!canEditFields}
                  value={expiredAt}
                  onChange={(e) => setExpiredAt(e.target.value)}
                  className="input-cic tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="detail-admin-note"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Ghi chú nội bộ
              </label>
              <textarea
                id="detail-admin-note"
                rows={3}
                disabled={!canEditFields}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="input-cic min-h-[80px] py-2"
              />
            </div>

            {/* Read-only Workstation Allocation Card (IT customer managed) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
                  <Monitor className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                  <span>Phân bổ máy trạm (IT khách hàng khai báo)</span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                  {USAGE_STATUS_LABELS[target.key.usageStatus]}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2 tabular-nums">
                <div>
                  <span className="text-slate-400">Tên máy PC: </span>
                  <span className="font-medium text-slate-800">
                    {target.key.pcName ?? "Chưa khai báo"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Địa chỉ MAC: </span>
                  <span className="font-medium text-slate-800">
                    {target.key.macAddress ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Người dùng cuối: </span>
                  <span className="font-medium text-slate-800">
                    {target.key.endUserName ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Phòng ban: </span>
                  <span className="font-medium text-slate-800">
                    {target.key.department ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Email / SĐT: </span>
                  <span className="text-slate-700">
                    {target.key.endUserEmail || target.key.endUserPhone
                      ? [target.key.endUserEmail, target.key.endUserPhone]
                          .filter(Boolean)
                          .join(" · ")
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Kích hoạt thực tế: </span>
                  <span className="text-slate-700">
                    {formatKeyDate(target.key.activatedAt)}
                  </span>
                </div>
              </div>
            </div>
          </form>
        ) : target ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <History className="h-4 w-4 text-slate-500" strokeWidth={1.75} />
                <span>Đối chiếu trạng thái qua OpenAPI hãng</span>
              </div>
              <div className="text-[12.5px] text-slate-600 tabular-nums">
                Lần kiểm tra gần nhất:{" "}
                <strong>{formatKeyDate(target.key.lastCheckedAt)}</strong> · Trạng thái hiện tại:{" "}
                <strong>{VENDOR_STATUS_LABELS[target.key.vendorStatus]}</strong>
              </div>
            </div>
            <div className="rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center text-[13px] text-slate-500">
              Lịch sử chi tiết các phiên gọi OpenAPI hãng (GstarCAD / enjiCAD) sẽ tự động ghi nhận
              khi kích hoạt kết nối hãng ở Phase 5.
            </div>
          </div>
        ) : null}
      </SlideOverPanel>

      <RevokeKeyDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        target={target}
        onRevoked={(updated, returnedToPool) => {
          onRevoked(updated, returnedToPool);
          onOpenChange(false);
        }}
      />
    </>
  );
}

"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  FormSectionCard,
  FieldGroup,
  FilledInput,
  FilledSelect,
  FilledTextarea,
} from "@/components/ui/filled-input";
import type { Customer } from "@/features/customers/schema";
import type { PortalAccountListItem } from "@/features/customer-contacts/schema";

interface PortalAccountDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: PortalAccountListItem | null;
  customers: Customer[];
  onSaved: (item: PortalAccountListItem, isNew: boolean) => void;
}

export function PortalAccountDrawer({
  open,
  onOpenChange,
  editingItem,
  customers,
  onSaved,
}: PortalAccountDrawerProps) {
  const [customerId, setCustomerId] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [position, setPosition] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [canLogin, setCanLogin] = React.useState(true);
  const [isActive, setIsActive] = React.useState(true);
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setPassword("");
    if (editingItem) {
      setCustomerId(editingItem.contact.customerId);
      setFullName(editingItem.contact.fullName);
      setPosition(editingItem.contact.position ?? "");
      setEmail(editingItem.contact.email);
      setPhone(editingItem.contact.phone ?? "");
      setUsername(editingItem.contact.username ?? "");
      setCanLogin(editingItem.contact.canLogin);
      setIsActive(editingItem.contact.isActive);
      setNote(editingItem.contact.note ?? "");
    } else {
      setCustomerId(customers[0]?.id ?? "");
      setFullName("");
      setPosition("");
      setEmail("");
      setPhone("");
      setUsername("");
      setCanLogin(true);
      setIsActive(true);
      setNote("");
    }
  }, [open, editingItem, customers]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = editingItem
        ? {
            fullName: fullName.trim(),
            position: position.trim() || null,
            email: email.trim(),
            phone: phone.trim() || null,
            username: username.trim() || null,
            canLogin,
            isActive,
            newPassword: password.trim() || undefined,
            note: note.trim() || null,
          }
        : {
            customerId,
            fullName: fullName.trim(),
            position: position.trim() || null,
            email: email.trim(),
            phone: phone.trim() || null,
            username: username.trim() || null,
            canLogin,
            isActive,
            initialPassword: password.trim() || undefined,
            note: note.trim() || null,
          };

      const url = editingItem
        ? `/api/admin/portal-accounts/${editingItem.contact.id}`
        : "/api/admin/portal-accounts";
      const res = await fetch(url, {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: PortalAccountListItem;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu tài khoản Cổng Khách hàng.");
        return;
      }

      toast.success(
        editingItem
          ? `Đã cập nhật tài khoản ${json.data.contact.fullName}.`
          : `Đã cấp tài khoản Portal cho ${json.data.contact.email}.`,
      );
      onSaved(json.data, !editingItem);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu tài khoản Portal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={
        editingItem ? "Cập nhật Tài khoản Portal" : "Cấp Tài khoản Cổng Khách hàng"
      }
      footer={
        <>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="portal-account-form"
            disabled={submitting}
            className="btn-primary-cic inline-flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{submitting ? "Đang lưu..." : "Lưu tài khoản"}</span>
          </button>
        </>
      }
    >
      <form id="portal-account-form" onSubmit={handleSubmit} className="space-y-4">
        <FormSectionCard title="1. Đơn vị quản lý & Đầu mối IT">
          <FieldGroup
            label="Đơn vị khách hàng"
            required
            tooltip="1 địa chỉ email có thể gắn với nhiều đơn vị (IT Tập đoàn), nhưng không trùng trong cùng 1 đơn vị."
          >
            <FilledSelect
              value={customerId}
              disabled={Boolean(editingItem)}
              onChange={(e) => setCustomerId(e.target.value)}
              required
            >
              <option value="">— Chọn đơn vị khách hàng —</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.taxCode})
                </option>
              ))}
            </FilledSelect>
          </FieldGroup>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup label="Họ tên đầu mối IT" required>
              <FilledInput
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Văn Minh"
                required
              />
            </FieldGroup>
            <FieldGroup label="Chức vụ / Phòng ban">
              <FilledInput
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="VD: Chuyên viên CNTT"
              />
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup
              label="Email đăng nhập Portal"
              required
              tooltip="Dùng trực tiếp để nhận mã xác thực Email OTP 6 chữ số hoặc đăng nhập mật khẩu."
            >
              <FilledInput
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="it.admin@company.vn"
                required
              />
            </FieldGroup>
            <FieldGroup label="Số điện thoại">
              <FilledInput
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912 345 678"
                className="tabular-nums"
              />
            </FieldGroup>
          </div>
        </FormSectionCard>

        <FormSectionCard title="2. Quyền truy cập & Mật khẩu (Tùy chọn)">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FieldGroup label="Tên đăng nhập phụ">
              <FilledInput
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="VD: it_evntg"
              />
            </FieldGroup>
            <FieldGroup
              label={editingItem ? "Đặt mật khẩu mới" : "Mật khẩu ban đầu"}
              tooltip="Không bắt buộc vì khách có thể đăng nhập ngay bằng Email OTP 6 số. Nếu đặt mật khẩu mới sẽ tự đồng bộ cho các đơn vị cùng email."
            >
              <FilledInput
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Để trống để dùng Email OTP 6 số"
              />
            </FieldGroup>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={canLogin}
                onChange={(e) => setCanLogin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Cho phép đăng nhập qlkh.cic.com.vn</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Đang hoạt động</span>
            </label>
          </div>

          <FieldGroup label="Ghi chú nội bộ">
            <FilledTextarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FieldGroup>
        </FormSectionCard>
      </form>
    </SlideOverPanel>
  );
}

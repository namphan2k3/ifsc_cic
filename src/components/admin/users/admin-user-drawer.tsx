"use client";

import * as React from "react";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  FieldGroup,
  FilledInput,
  FormSectionCard,
  SelectableCardGroup,
  type SelectableOption,
} from "@/components/ui/filled-input";
import { toast } from "@/components/ui/toast-provider";
import type { AdminRole, AdminUser } from "@/features/admin-users/schema";

const ROLE_OPTIONS: readonly SelectableOption<AdminRole>[] = [
  { value: "license_operator", label: "Chuyên viên bản quyền" },
  { value: "sales_viewer", label: "Kinh doanh (Tra cứu)" },
  { value: "super_admin", label: "Quản trị hệ thống" },
];

type DataScope = "all_company" | "unit_only" | "own_contracts";

const SCOPE_OPTIONS: readonly SelectableOption<DataScope>[] = [
  { value: "all_company", label: "Toàn công ty" },
  { value: "unit_only", label: "Theo đơn vị / chi nhánh" },
  { value: "own_contracts", label: "Chỉ HĐ phụ trách" },
];

export interface AdminUserDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUser: AdminUser | null;
  onSaved: (user: AdminUser) => void;
}

export function AdminUserDrawer({
  open,
  onOpenChange,
  editingUser,
  onSaved,
}: AdminUserDrawerProps) {
  const [username, setUsername] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [unitCode, setUnitCode] = React.useState("");
  const [role, setRole] = React.useState<AdminRole>("license_operator");
  const [dataScope, setDataScope] = React.useState<DataScope>("all_company");
  const [password, setPassword] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setError(null);
    setPassword("");
    if (editingUser) {
      setUsername(editingUser.username);
      setEmail(editingUser.email);
      setFullName(editingUser.fullName);
      setUnitCode(editingUser.unitCode ?? "");
      setRole(editingUser.role);
      setDataScope(editingUser.role === "sales_viewer" ? "unit_only" : "all_company");
    } else {
      setUsername("");
      setEmail("");
      setFullName("");
      setUnitCode("");
      setRole("license_operator");
      setDataScope("all_company");
    }
  }, [editingUser, open]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const endpoint = editingUser
        ? `/api/admin/users/${editingUser.id}`
        : "/api/admin/users";
      const method = editingUser ? "PATCH" : "POST";

      const payload: Record<string, unknown> = editingUser
        ? {
            email,
            fullName,
            unitCode: unitCode || null,
            role,
            ...(password.trim() ? { password } : {}),
          }
        : {
            username,
            email,
            fullName,
            unitCode: unitCode || null,
            role,
            password,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { data?: AdminUser; error?: string };
      if (!res.ok || !json.data) {
        setError(json.error ?? "Không thể lưu tài khoản nhân sự.");
        return;
      }

      toast.success(
        editingUser
          ? "Đã cập nhật phân quyền nhân sự."
          : "Đã thêm nhân sự mới thành công.",
      );
      onSaved(json.data);
      onOpenChange(false);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      title={editingUser ? `Phân quyền: ${editingUser.fullName}` : "Thêm nhân sự mới"}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic uppercase"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="admin-user-form"
            disabled={saving}
            className="btn-primary-cic uppercase"
          >
            {saving ? "Đang lưu..." : "Lưu phân quyền"}
          </button>
        </>
      }
    >
      <form
        id="admin-user-form"
        onSubmit={(e) => void handleSave(e)}
        className="space-y-5"
      >
        <FormSectionCard title="Vai trò & Phạm vi truy cập dữ liệu">
          <FieldGroup
            label="Nhóm vai trò chính"
            required
            tooltip="Chuyên viên bản quyền được cấp/quản lý Key; Kinh doanh tra cứu Key & tải Giấy xác nhận; Quản trị hệ thống toàn quyền."
          >
            <SelectableCardGroup
              options={ROLE_OPTIONS}
              value={role}
              onChange={setRole}
            />
          </FieldGroup>

          <FieldGroup
            label="Giới hạn phạm vi dữ liệu"
            required
            tooltip="Kiểm soát nhân sự được thấy toàn bộ khách hàng CIC, chỉ khách thuộc Trung tâm/Chi nhánh của mình, hay chỉ hợp đồng do mình phụ trách."
          >
            <SelectableCardGroup
              options={SCOPE_OPTIONS}
              value={dataScope}
              onChange={setDataScope}
            />
          </FieldGroup>
        </FormSectionCard>

        <FormSectionCard title="Thông tin nhân sự & tài khoản">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldGroup label="Họ và tên" htmlFor="staff-fullname" required>
              <FilledInput
                id="staff-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Trần Thu Hà"
                required
              />
            </FieldGroup>

            <FieldGroup label="Đơn vị công tác" htmlFor="staff-unit">
              <FilledInput
                id="staff-unit"
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
                placeholder="Trung tâm DCS"
              />
            </FieldGroup>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!editingUser && (
              <FieldGroup label="Tên đăng nhập" htmlFor="staff-username" required>
                <FilledInput
                  id="staff-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ha.tt"
                  required
                />
              </FieldGroup>
            )}

            <div className={editingUser ? "sm:col-span-2" : ""}>
              <FieldGroup label="Email công vụ" htmlFor="staff-email" required>
                <FilledInput
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ha.tt@cic.com.vn"
                  required
                />
              </FieldGroup>
            </div>
          </div>

          <FieldGroup
            label={editingUser ? "Đặt lại mật khẩu mới" : "Mật khẩu khởi tạo"}
            htmlFor="staff-pwd"
            required={!editingUser}
            tooltip="Tối thiểu 8 ký tự, tự động mã hóa một chiều. Để trống nếu không đổi mật khẩu hiện tại."
          >
            <FilledInput
              id="staff-pwd"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingUser ? "••••••••" : "Tối thiểu 8 ký tự"}
              required={!editingUser}
            />
          </FieldGroup>
        </FormSectionCard>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
            {error}
          </div>
        )}
      </form>
    </SlideOverPanel>
  );
}

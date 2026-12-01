"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import {
  FormSectionCard,
  FieldGroup,
  FilledInput,
  FilledSelect,
} from "@/components/ui/filled-input";
import {
  ENTITY_TYPE_LABELS,
  type Customer,
  type EntityType,
  type TaxCodeLookupResult,
} from "@/features/customers/schema";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import { Customer360RelatedTabs } from "./customer-360-related-tabs";
import { CustomerRepAndOwnerSection } from "./customer-rep-owner-section";

interface Customer360DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCustomer: Customer | null;
  contacts: CustomerContact[];
  contracts: ContractListItem[];
  licenseKeys: LicenseKeyListItem[];
  canManage: boolean;
  onSaved: (customer: Customer, isNew: boolean) => void;
}

type DrawerTab = "profile" | "keys" | "portal";

export function Customer360Drawer({
  open,
  onOpenChange,
  editingCustomer,
  contacts,
  contracts,
  licenseKeys,
  canManage,
  onSaved,
}: Customer360DrawerProps) {
  const [activeTab, setActiveTab] = React.useState<DrawerTab>("profile");
  const [entityType, setEntityType] = React.useState<EntityType>("enterprise");
  const [taxCode, setTaxCode] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [shortName, setShortName] = React.useState("");
  const [province, setProvince] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [representativeName, setRepresentativeName] = React.useState("");
  const [representativeTitle, setRepresentativeTitle] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [leadUnit, setLeadUnit] = React.useState("");
  const [saleOwnerName, setSaleOwnerName] = React.useState("");
  const [saleOwnerEmail, setSaleOwnerEmail] = React.useState("");
  const [note, setNote] = React.useState("");

  const [lookingUp, setLookingUp] = React.useState(false);
  const [lookupResult, setLookupResult] = React.useState<TaxCodeLookupResult | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setActiveTab("profile");
    setLookupResult(null);

    if (editingCustomer) {
      setEntityType(editingCustomer.entityType);
      setTaxCode(editingCustomer.taxCode);
      setCompanyName(editingCustomer.companyName);
      setShortName(editingCustomer.shortName ?? "");
      setProvince(editingCustomer.province ?? "");
      setAddress(editingCustomer.address ?? "");
      setRepresentativeName(editingCustomer.representativeName ?? "");
      setRepresentativeTitle(editingCustomer.representativeTitle ?? "");
      setPhone(editingCustomer.phone ?? "");
      setEmail(editingCustomer.email ?? "");
      setWebsite(editingCustomer.website ?? "");
      setLeadUnit(editingCustomer.leadUnit ?? "");
      setSaleOwnerName(editingCustomer.saleOwnerName ?? "");
      setSaleOwnerEmail(editingCustomer.saleOwnerEmail ?? "");
      setNote(editingCustomer.note ?? "");
    } else {
      setEntityType("enterprise");
      setTaxCode("");
      setCompanyName("");
      setShortName("");
      setProvince("");
      setAddress("");
      setRepresentativeName("");
      setRepresentativeTitle("");
      setPhone("");
      setEmail("");
      setWebsite("");
      setLeadUnit("");
      setSaleOwnerName("");
      setSaleOwnerEmail("");
      setNote("");
    }
  }, [open, editingCustomer]);

  async function handleLookupMst() {
    if (!taxCode.trim()) {
      toast.error("Vui lòng nhập Mã số thuế trước khi tra cứu.");
      return;
    }
    setLookingUp(true);
    setLookupResult(null);
    try {
      const res = await fetch(
        `/api/admin/customers/lookup-mst?taxCode=${encodeURIComponent(taxCode.trim())}`,
      );
      const json = (await res.json()) as { data?: TaxCodeLookupResult };
      if (!json.data) {
        toast.error("Không tra cứu được MST. Vui lòng nhập tay.");
        return;
      }
      setLookupResult(json.data);
      if (json.data.taxCode) {
        setTaxCode(json.data.taxCode);
      }
      if (json.data.found && json.data.data) {
        setCompanyName(json.data.data.companyName);
        if (json.data.data.shortName) setShortName(json.data.data.shortName);
        if (json.data.data.address) setAddress(json.data.data.address);
        if (json.data.data.province) setProvince(json.data.data.province);
      }
    } catch {
      toast.error("Lỗi kết nối khi tra cứu MST. Bạn có thể nhập tay ngay.");
    } finally {
      setLookingUp(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManage) return;
    setSubmitting(true);
    try {
      const payload = {
        entityType,
        taxCode: taxCode.trim(),
        companyName: companyName.trim(),
        shortName: shortName.trim() || null,
        province: province.trim() || null,
        address: address.trim() || null,
        representativeName: representativeName.trim() || null,
        representativeTitle: representativeTitle.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        leadUnit: leadUnit.trim() || null,
        saleOwnerName: saleOwnerName.trim() || null,
        saleOwnerEmail: saleOwnerEmail.trim() || null,
        note: note.trim() || null,
      };

      const url = editingCustomer
        ? `/api/admin/customers/${editingCustomer.id}`
        : "/api/admin/customers";
      const res = await fetch(url, {
        method: editingCustomer ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { data?: Customer; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu hồ sơ khách hàng.");
        return;
      }
      toast.success(
        editingCustomer
          ? `Đã cập nhật hồ sơ "${json.data.companyName}".`
          : `Đã thêm khách hàng "${json.data.companyName}".`,
      );
      onSaved(json.data, !editingCustomer);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu khách hàng.");
    } finally {
      setSubmitting(false);
    }
  }

  const taxLabel =
    entityType === "enterprise"
      ? "Mã số thuế (10 hoặc 13 số)"
      : entityType === "state_agency"
        ? "Mã ĐVQHNS / MST Cơ quan"
        : "Số CCCD / SĐT định danh";

  const taxPlaceholder =
    entityType === "enterprise"
      ? "VD: 0300942001-012"
      : entityType === "state_agency"
        ? "VD: 1054829"
        : "VD: 001090012345";

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={editingCustomer ? editingCustomer.companyName : "Thêm Khách hàng mới"}
      footer={
        activeTab === "profile" && canManage ? (
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
            >
              Đóng
            </button>
            <button
              type="submit"
              form="customer-360-form"
              disabled={submitting}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{submitting ? "Đang lưu..." : "Lưu hồ sơ"}</span>
            </button>
          </>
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
      {/* 360° Summary & 3-Tab Switcher (when viewing/editing existing customer) */}
      {editingCustomer ? (
        <div className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="font-semibold text-slate-700">
              MST: <strong className="text-slate-900">{editingCustomer.taxCode}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span className="font-medium text-slate-600">
              {ENTITY_TYPE_LABELS[editingCustomer.entityType]}
            </span>
            <span className="text-slate-300">•</span>
            <span className="font-semibold text-emerald-700">
              Tài khoản Portal: {contacts.filter((c) => c.canLogin && c.isActive).length}
            </span>
          </div>

          <div className="scrollbar-thin flex items-center gap-4 overflow-x-auto whitespace-nowrap border-t border-slate-100 pt-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={
                activeTab === "profile"
                  ? "border-b-2 border-brand-600 pb-1.5 text-xs font-bold text-brand-600"
                  : "pb-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              }
            >
              1. Thông tin pháp nhân
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("keys")}
              className={
                activeTab === "keys"
                  ? "border-b-2 border-brand-600 pb-1.5 text-xs font-bold text-brand-600"
                  : "pb-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              }
            >
              2. Bản quyền đang sở hữu
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("portal")}
              className={
                activeTab === "portal"
                  ? "border-b-2 border-brand-600 pb-1.5 text-xs font-bold text-brand-600"
                  : "pb-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              }
            >
              3. Hợp đồng & Tài khoản Portal ({contacts.length})
            </button>
          </div>
        </div>
      ) : null}

      {activeTab === "profile" ? (
        <form id="customer-360-form" onSubmit={handleSubmit} className="space-y-4">
          <FormSectionCard title="1. Định danh pháp nhân & Tra cứu MST tự động">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FieldGroup
                label="Phân loại đơn vị"
                required
                tooltip="Doanh nghiệp hỗ trợ tra cứu MST tự động (timeout 3s). Cơ quan Nhà nước và Cá nhân nhập tay trực tiếp."
              >
                <FilledSelect
                  value={entityType}
                  disabled={!canManage}
                  onChange={(e) => {
                    setEntityType(e.target.value as EntityType);
                    setLookupResult(null);
                  }}
                >
                  {(Object.keys(ENTITY_TYPE_LABELS) as EntityType[]).map((key) => (
                    <option key={key} value={key}>
                      {ENTITY_TYPE_LABELS[key]}
                    </option>
                  ))}
                </FilledSelect>
              </FieldGroup>

              <FieldGroup label="Tên viết tắt">
                <FilledInput
                  value={shortName}
                  disabled={!canManage}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="VD: PC Tiền Giang"
                />
              </FieldGroup>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <FieldGroup
                  label={taxLabel}
                  required
                  tooltip="Chi nhánh 13 số tự động chuẩn hóa về dạng XXXXXXXXXX-XXX để chống trùng tuyệt đối."
                >
                  <FilledInput
                    value={taxCode}
                    disabled={!canManage}
                    onChange={(e) => setTaxCode(e.target.value)}
                    placeholder={taxPlaceholder}
                    required
                    className="uppercase tabular-nums"
                  />
                </FieldGroup>
              </div>
              {entityType === "enterprise" && canManage ? (
                <div className="sm:self-end">
                  <button
                    type="button"
                    disabled={lookingUp}
                    onClick={() => void handleLookupMst()}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-brand-200 bg-brand-50 px-3.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-50 sm:w-auto"
                  >
                    {lookingUp ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>{lookingUp ? "Đang tra cứu..." : "Tra cứu MST tự động"}</span>
                  </button>
                </div>
              ) : null}
            </div>

            {lookupResult ? (
              <div
                className={
                  lookupResult.found
                    ? "flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                    : "flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                }
              >
                {lookupResult.found ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                )}
                <span>
                  {lookupResult.message} ({lookupResult.latencyMs}ms)
                </span>
              </div>
            ) : null}

            <FieldGroup
              label="Tên pháp nhân đầy đủ"
              required
              tooltip="Sử dụng trực tiếp để in trên Biên bản bàn giao & Giấy xác nhận chuẩn Nghị định 30."
            >
              <FilledInput
                value={companyName}
                disabled={!canManage}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="VD: CÔNG TY ĐIỆN LỰC TIỀN GIANG"
                required
              />
            </FieldGroup>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FieldGroup label="Địa chỉ trụ sở">
                  <FilledInput
                    value={address}
                    disabled={!canManage}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                  />
                </FieldGroup>
              </div>
              <FieldGroup label="Tỉnh / Thành phố">
                <FilledInput
                  value={province}
                  disabled={!canManage}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="VD: Hà Nội"
                />
              </FieldGroup>
            </div>
          </FormSectionCard>

          <CustomerRepAndOwnerSection
            values={{
              representativeName,
              representativeTitle,
              phone,
              email,
              website,
              leadUnit,
              saleOwnerName,
              saleOwnerEmail,
              note,
            }}
            canManage={canManage}
            onChange={(field, val) => {
              if (field === "representativeName") setRepresentativeName(val);
              if (field === "representativeTitle") setRepresentativeTitle(val);
              if (field === "phone") setPhone(val);
              if (field === "email") setEmail(val);
              if (field === "website") setWebsite(val);
              if (field === "leadUnit") setLeadUnit(val);
              if (field === "saleOwnerName") setSaleOwnerName(val);
              if (field === "saleOwnerEmail") setSaleOwnerEmail(val);
              if (field === "note") setNote(val);
            }}
          />
        </form>
      ) : (
        <Customer360RelatedTabs
          activeTab={activeTab}
          contacts={contacts}
          contracts={contracts}
          licenseKeys={licenseKeys}
        />
      )}
    </SlideOverPanel>
  );
}

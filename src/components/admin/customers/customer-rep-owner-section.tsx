"use client";

import {
  FormSectionCard,
  FieldGroup,
  FilledInput,
  FilledTextarea,
} from "@/components/ui/filled-input";

export interface CustomerContactSectionValues {
  representativeName: string;
  representativeTitle: string;
  phone: string;
  email: string;
  website: string;
  leadUnit: string;
  saleOwnerName: string;
  saleOwnerEmail: string;
  note: string;
}

interface CustomerRepAndOwnerSectionProps {
  values: CustomerContactSectionValues;
  canManage: boolean;
  onChange: <K extends keyof CustomerContactSectionValues>(
    field: K,
    value: CustomerContactSectionValues[K],
  ) => void;
}

export function CustomerRepAndOwnerSection({
  values,
  canManage,
  onChange,
}: CustomerRepAndOwnerSectionProps) {
  return (
    <FormSectionCard title="2. Đại diện ký Biên bản & Đầu mối phụ trách CIC">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FieldGroup label="Họ tên đại diện ký NĐ30">
          <FilledInput
            value={values.representativeName}
            disabled={!canManage}
            onChange={(e) => onChange("representativeName", e.target.value)}
            placeholder="VD: Lê Hữu Đức"
          />
        </FieldGroup>
        <FieldGroup label="Chức vụ đại diện">
          <FilledInput
            value={values.representativeTitle}
            disabled={!canManage}
            onChange={(e) => onChange("representativeTitle", e.target.value)}
            placeholder="VD: Phó Giám đốc"
          />
        </FieldGroup>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <FieldGroup label="Điện thoại">
          <FilledInput
            value={values.phone}
            disabled={!canManage}
            onChange={(e) => onChange("phone", e.target.value)}
            className="tabular-nums"
          />
        </FieldGroup>
        <FieldGroup label="Email đơn vị">
          <FilledInput
            type="email"
            value={values.email}
            disabled={!canManage}
            onChange={(e) => onChange("email", e.target.value)}
          />
        </FieldGroup>
        <FieldGroup label="Website">
          <FilledInput
            value={values.website}
            disabled={!canManage}
            onChange={(e) => onChange("website", e.target.value)}
            placeholder="https://..."
          />
        </FieldGroup>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <FieldGroup label="Đơn vị CIC phụ trách">
          <FilledInput
            value={values.leadUnit}
            disabled={!canManage}
            onChange={(e) => onChange("leadUnit", e.target.value)}
            placeholder="VD: Trung tâm Phần mềm"
          />
        </FieldGroup>
        <FieldGroup label="Sale phụ trách">
          <FilledInput
            value={values.saleOwnerName}
            disabled={!canManage}
            onChange={(e) => onChange("saleOwnerName", e.target.value)}
            placeholder="VD: Nguyễn Văn An"
          />
        </FieldGroup>
        <FieldGroup
          label="Email Sale nhận cảnh báo"
          tooltip="Tự động điền sẵn khi lập Hợp đồng mới và nhận email nhắc hạn bản quyền."
        >
          <FilledInput
            type="email"
            value={values.saleOwnerEmail}
            disabled={!canManage}
            onChange={(e) => onChange("saleOwnerEmail", e.target.value)}
            placeholder="sale@cic.com.vn"
          />
        </FieldGroup>
      </div>

      <FieldGroup label="Ghi chú nội bộ">
        <FilledTextarea
          rows={2}
          value={values.note}
          disabled={!canManage}
          onChange={(e) => onChange("note", e.target.value)}
        />
      </FieldGroup>
    </FormSectionCard>
  );
}

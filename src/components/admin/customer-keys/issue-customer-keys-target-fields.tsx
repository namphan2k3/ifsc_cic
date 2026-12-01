"use client";

import * as React from "react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";

interface IssueCustomerKeysTargetFieldsProps {
  customers: Customer[];
  customerId: string;
  onCustomerChange: (id: string) => void;
  customerContracts: ContractListItem[];
  contractId: string;
  onContractChange: (id: string) => void;
  selectedContract: ContractListItem | null;
  contractItemId: string;
  onContractItemChange: (id: string) => void;
  activeProducts: Product[];
  productId: string;
  onProductChange: (id: string) => void;
  version: string;
  onVersionChange: (v: string) => void;
  licenseTypeOptions: string[];
  licenseTypeLabel: string;
  onLicenseTypeChange: (v: string) => void;
}

export function IssueCustomerKeysTargetFields({
  customers,
  customerId,
  onCustomerChange,
  customerContracts,
  contractId,
  onContractChange,
  selectedContract,
  contractItemId,
  onContractItemChange,
  activeProducts,
  productId,
  onProductChange,
  version,
  onVersionChange,
  licenseTypeOptions,
  licenseTypeLabel,
  onLicenseTypeChange,
}: IssueCustomerKeysTargetFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label
          htmlFor="issue-customer"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Khách hàng thụ hưởng *
        </label>
        <select
          id="issue-customer"
          required
          value={customerId}
          onChange={(e) => onCustomerChange(e.target.value)}
          className="input-cic"
        >
          <option value="">-- Chọn khách hàng --</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.companyName} ({c.taxCode})
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label
          htmlFor="issue-contract"
          className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          <span>Hợp đồng / Đợt cấp</span>
          <InfoTooltip content="Có thể để trống khi cấp Key dùng thử (Demo) hoặc bảo hành lẻ, nhưng bắt buộc ghi rõ lý do vào Ghi chú nội bộ." />
        </label>
        <select
          id="issue-contract"
          value={contractId}
          onChange={(e) => onContractChange(e.target.value)}
          className="input-cic"
        >
          <option value="">Không gắn Hợp đồng (Key Demo / Bảo hành lẻ)</option>
          {customerContracts.map((c) => (
            <option key={c.contract.id} value={c.contract.id}>
              {c.contract.contractCode} ({c.totalIssued}/{c.totalQuantity} đã cấp)
            </option>
          ))}
        </select>
      </div>

      {selectedContract ? (
        <div className="sm:col-span-2">
          <label
            htmlFor="issue-contract-item"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Dòng sản phẩm trên Hợp đồng *
          </label>
          <select
            id="issue-contract-item"
            required
            value={contractItemId}
            onChange={(e) => onContractItemChange(e.target.value)}
            className="input-cic"
          >
            {selectedContract.contract.items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.productNameSnapshot}
                {it.version ? ` · v${it.version}` : ""}
                {it.licenseDurationLabel ? ` · ${it.licenseDurationLabel}` : ""} — Đã cấp{" "}
                {it.issuedCount}/{it.quantity}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="sm:col-span-2">
          <label
            htmlFor="issue-product"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Sản phẩm phần mềm *
          </label>
          <select
            id="issue-product"
            required
            value={productId}
            onChange={(e) => onProductChange(e.target.value)}
            className="input-cic"
          >
            <option value="">-- Chọn sản phẩm --</option>
            {activeProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label
          htmlFor="issue-version"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Phiên bản
        </label>
        <input
          id="issue-version"
          type="text"
          value={version}
          onChange={(e) => onVersionChange(e.target.value)}
          placeholder="VD: 2025, 2026"
          className="input-cic"
        />
      </div>

      <div>
        <label
          htmlFor="issue-license-type"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Kiểu bản quyền
        </label>
        <select
          id="issue-license-type"
          value={licenseTypeLabel}
          onChange={(e) => onLicenseTypeChange(e.target.value)}
          className="input-cic"
        >
          <option value="">Tự khớp mọi kiểu trong Kho</option>
          {licenseTypeOptions.map((label) => (
            <option key={label} value={label}>
              {label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

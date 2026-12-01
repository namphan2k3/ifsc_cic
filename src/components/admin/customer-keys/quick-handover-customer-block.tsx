"use client";

import * as React from "react";
import { Building2, FileText, Loader2, Plus, Search, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { Customer, EntityType } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";

export interface QuickNewCustomerDraft {
  entityType: EntityType;
  taxCode: string;
  companyName: string;
  address: string;
  province: string;
  representativeName: string;
  representativeTitle: string;
  phone: string;
  email: string;
  saleOwnerName: string;
  saleOwnerEmail: string;
}

export interface QuickNewContractDraft {
  contractCode: string;
  signedDate: string;
  saleOwnerName: string;
  saleOwnerEmail: string;
  warrantyInfo: string;
}

interface QuickHandoverCustomerBlockProps {
  customers: Customer[];
  contracts: ContractListItem[];
  customerMode: "existing" | "new";
  onCustomerModeChange: (mode: "existing" | "new") => void;
  selectedCustomerId: string;
  onSelectCustomerId: (id: string) => void;
  newCustomer: QuickNewCustomerDraft;
  onNewCustomerChange: (patch: Partial<QuickNewCustomerDraft>) => void;

  contractMode: "existing" | "new";
  onContractModeChange: (mode: "existing" | "new") => void;
  selectedContractId: string;
  onSelectContractId: (id: string) => void;
  newContract: QuickNewContractDraft;
  onNewContractChange: (patch: Partial<QuickNewContractDraft>) => void;
}

export function QuickHandoverCustomerBlock({
  customers,
  contracts,
  customerMode,
  onCustomerModeChange,
  selectedCustomerId,
  onSelectCustomerId,
  newCustomer,
  onNewCustomerChange,
  contractMode,
  onContractModeChange,
  selectedContractId,
  onSelectContractId,
  newContract,
  onNewContractChange,
}: QuickHandoverCustomerBlockProps) {
  const [lookingUpMst, setLookingUpMst] = React.useState(false);

  const customerContracts = React.useMemo(
    () =>
      contracts.filter(
        (c) =>
          c.contract.customerId === selectedCustomerId &&
          c.contract.contractStatus !== "cancelled",
      ),
    [contracts, selectedCustomerId],
  );

  async function handleLookupMst() {
    const raw = newCustomer.taxCode.trim();
    if (!raw) {
      toast.error("Vui lòng nhập Mã số thuế trước khi tra cứu.");
      return;
    }

    // Local directory check first (`docs/09 Mục 2.1`): auto-select existing customer!
    const normalizedInput = raw.replace(/\s+/g, "");
    const localHit = customers.find(
      (c) => c.taxCode.replace(/\s+/g, "") === normalizedInput,
    );
    if (localHit) {
      onCustomerModeChange("existing");
      onSelectCustomerId(localHit.id);
      toast.success(
        `Đã khớp hồ sơ có sẵn: ${localHit.companyName}. Hệ thống tự động chọn khách hàng này.`,
      );
      return;
    }

    setLookingUpMst(true);
    try {
      const res = await fetch(
        `/api/admin/customers/lookup-mst?taxCode=${encodeURIComponent(raw)}`,
      );
      const json = (await res.json()) as {
        data?: {
          found: boolean;
          message: string;
          data?: {
            companyName: string;
            address: string | null;
            province: string | null;
          };
        };
      };
      if (res.ok && json.data?.found && json.data.data) {
        onNewCustomerChange({
          companyName: json.data.data.companyName,
          address: json.data.data.address ?? "",
          province: json.data.data.province ?? "",
        });
        toast.success(json.data.message);
      } else {
        toast.warning(
          json.data?.message ??
            "Không tra cứu tự động được lúc này, vui lòng nhập tay tên đơn vị.",
        );
      }
    } catch {
      toast.warning("Kết nối tra cứu MST tạm gián đoạn, vui lòng nhập tay.");
    } finally {
      setLookingUpMst(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-600">
            1
          </span>
          <span>Khách hàng &amp; Hợp đồng</span>
        </h3>
        <InfoTooltip content="Chọn khách hàng và hợp đồng có sẵn hoặc tạo nhanh ngay tại chỗ theo Mã số thuế." />
      </div>

      {/* Customer selector OR inline quick-create */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Building2 className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
            <span>Khách hàng nhận bản quyền *</span>
          </label>
          {customerMode === "existing" ? (
            <button
              type="button"
              onClick={() => {
                onCustomerModeChange("new");
                onContractModeChange("new");
              }}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:text-brand-700"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Tạo nhanh theo MST</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onCustomerModeChange("existing")}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 hover:text-slate-700"
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Chọn khách đã có</span>
            </button>
          )}
        </div>

        {customerMode === "existing" ? (
          <select
            aria-label="Chọn khách hàng nhận bản quyền"
            value={selectedCustomerId}
            onChange={(e) => onSelectCustomerId(e.target.value)}
            className="input-cic"
          >
            <option value="">-- Chọn đơn vị khách hàng --</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName} (MST: {c.taxCode})
              </option>
            ))}
          </select>
        ) : (
          <div className="space-y-3 rounded-xl border border-brand-200/70 bg-brand-50/30 p-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Phân loại
                </label>
                <select
                  aria-label="Phân loại đơn vị"
                  value={newCustomer.entityType}
                  onChange={(e) =>
                    onNewCustomerChange({
                      entityType: e.target.value as EntityType,
                    })
                  }
                  className="input-cic bg-white"
                >
                  <option value="enterprise">Doanh nghiệp</option>
                  <option value="state_agency">Cơ quan Nhà nước</option>
                  <option value="individual">Cá nhân</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Mã số thuế / Mã ĐVQHNS *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCustomer.taxCode}
                    onChange={(e) =>
                      onNewCustomerChange({ taxCode: e.target.value })
                    }
                    placeholder="VD: 0300942001-012"
                    className="input-cic flex-1 bg-white tabular-nums"
                  />
                  {newCustomer.entityType === "enterprise" ? (
                    <button
                      type="button"
                      onClick={() => void handleLookupMst()}
                      disabled={lookingUpMst}
                      className="btn-secondary-cic shrink-0 px-3 text-[12px]"
                    >
                      {lookingUpMst ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                      <span>Tra cứu MST</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Tên pháp nhân đầy đủ *
              </label>
              <input
                type="text"
                value={newCustomer.companyName}
                onChange={(e) =>
                  onNewCustomerChange({ companyName: e.target.value })
                }
                placeholder="VD: CÔNG TY CỔ PHẦN TƯ VẤN XÂY DỰNG ĐIỆN 2"
                className="input-cic bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Địa chỉ trụ sở
                </label>
                <input
                  type="text"
                  value={newCustomer.address}
                  onChange={(e) =>
                    onNewCustomerChange({ address: e.target.value })
                  }
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/TP..."
                  className="input-cic bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Đại diện ký Biên bản
                </label>
                <input
                  type="text"
                  value={newCustomer.representativeName}
                  onChange={(e) =>
                    onNewCustomerChange({ representativeName: e.target.value })
                  }
                  placeholder="VD: Nguyễn Văn A"
                  className="input-cic bg-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Contract selector OR inline quick-create */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <FileText className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
            <span>Hợp đồng / Đợt cấp Key *</span>
          </label>
          {customerMode === "existing" ? (
            contractMode === "existing" ? (
              <button
                type="button"
                onClick={() => onContractModeChange("new")}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:text-brand-700"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Tạo HĐ mới</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onContractModeChange("existing")}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 hover:text-slate-700"
              >
                <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Chọn HĐ có sẵn</span>
              </button>
            )
          ) : null}
        </div>

        {contractMode === "existing" && customerMode === "existing" ? (
          customerContracts.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[12px] text-amber-800">
              <span>Đơn vị này chưa có Hợp đồng đang mở.</span>
              <button
                type="button"
                onClick={() => onContractModeChange("new")}
                className="font-semibold text-brand-600 hover:underline"
              >
                + Tạo HĐ mới ngay
              </button>
            </div>
          ) : (
            <select
              aria-label="Chọn hợp đồng hoặc đợt cấp"
              value={selectedContractId}
              onChange={(e) => onSelectContractId(e.target.value)}
              className="input-cic"
            >
              <option value="">-- Chọn Hợp đồng / Đợt cấp --</option>
              {customerContracts.map((c) => (
                <option key={c.contract.id} value={c.contract.id}>
                  {c.contract.contractCode} — Đã cấp {c.totalIssued}/{c.totalQuantity} Key
                </option>
              ))}
            </select>
          )
        ) : (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Số Hợp đồng / Đợt cấp mới *
              </label>
              <input
                type="text"
                value={newContract.contractCode}
                onChange={(e) =>
                  onNewContractChange({ contractCode: e.target.value })
                }
                placeholder="VD: HĐ-2026/128-CIC-PM"
                className="input-cic bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Ngày ký
              </label>
              <input
                type="date"
                value={newContract.signedDate}
                onChange={(e) =>
                  onNewContractChange({ signedDate: e.target.value })
                }
                className="input-cic bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Sale phụ trách
              </label>
              <input
                type="text"
                value={newContract.saleOwnerName}
                onChange={(e) =>
                  onNewContractChange({ saleOwnerName: e.target.value })
                }
                placeholder="VD: Lê Minh Tuấn"
                className="input-cic bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Email Sale nhận cảnh báo gia hạn
              </label>
              <input
                type="email"
                value={newContract.saleOwnerEmail}
                onChange={(e) =>
                  onNewContractChange({ saleOwnerEmail: e.target.value })
                }
                placeholder="sale@cic.com.vn"
                className="input-cic bg-white"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

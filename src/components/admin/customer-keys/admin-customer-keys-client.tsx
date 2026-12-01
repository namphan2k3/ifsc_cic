"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  KeyRound,
  MonitorOff,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  VENDOR_STATUS_LABELS,
  type LicenseKeyListItem,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import type { Customer } from "@/features/customers/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { Product } from "@/features/products/schema";
import type { KeyPoolListItem } from "@/features/key-pool/schema";
import {
  downloadCustomerKeysCsv,
  formatKeyDate,
  VENDOR_BADGE_CLASS,
} from "./customer-keys-helpers";
import { IssueCustomerKeysDrawer } from "./issue-customer-keys-drawer";
import { CustomerKeyDetailDrawer } from "./customer-key-detail-drawer";

interface AdminCustomerKeysClientProps {
  initialKeys: LicenseKeyListItem[];
  customers: Customer[];
  initialContracts: ContractListItem[];
  products: Product[];
  initialInStockPool: KeyPoolListItem[];
  licenseTypeOptions: string[];
  canManage: boolean;
}

export function AdminCustomerKeysClient({
  initialKeys,
  customers,
  initialContracts,
  products,
  initialInStockPool,
  licenseTypeOptions,
  canManage,
}: AdminCustomerKeysClientProps) {
  const [keys, setKeys] = React.useState<LicenseKeyListItem[]>(initialKeys);
  const [contracts, setContracts] = React.useState<ContractListItem[]>(initialContracts);
  const [inStockPool, setInStockPool] = React.useState<KeyPoolListItem[]>(initialInStockPool);
  const [search, setSearch] = React.useState("");
  const [productFilter, setProductFilter] = React.useState("all");
  const [contractFilter, setContractFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<LicenseVendorStatus | "all">("all");
  const [issueOpen, setIssueOpen] = React.useState(false);
  const [detailTarget, setDetailTarget] = React.useState<LicenseKeyListItem | null>(null);

  const stats = React.useMemo(() => {
    let activeTotal = 0;
    let activated = 0;
    let expiringOrExpired = 0;
    let unassignedPc = 0;

    for (const row of keys) {
      if (row.key.vendorStatus !== "revoked") {
        activeTotal += 1;
        if (!row.key.pcName) unassignedPc += 1;
      }
      if (row.key.vendorStatus === "activated") activated += 1;
      if (
        row.key.vendorStatus === "expiring_soon" ||
        row.key.vendorStatus === "expired"
      ) {
        expiringOrExpired += 1;
      }
    }
    return { activeTotal, activated, expiringOrExpired, unassignedPc };
  }, [keys]);

  const filteredKeys = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return keys.filter((row) => {
      if (productFilter !== "all" && row.key.productId !== productFilter) return false;
      if (contractFilter === "none" && row.key.contractId !== null) return false;
      if (
        contractFilter !== "all" &&
        contractFilter !== "none" &&
        row.key.contractId !== contractFilter
      ) {
        return false;
      }
      if (statusFilter !== "all" && row.key.vendorStatus !== statusFilter) return false;
      if (q) {
        const hit =
          row.key.keyCode.toLowerCase().includes(q) ||
          row.companyName.toLowerCase().includes(q) ||
          row.taxCode.toLowerCase().includes(q) ||
          (row.contractCode?.toLowerCase().includes(q) ?? false) ||
          row.productName.toLowerCase().includes(q) ||
          (row.key.pcName?.toLowerCase().includes(q) ?? false) ||
          (row.key.macAddress?.toLowerCase().includes(q) ?? false) ||
          (row.key.endUserName?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [keys, search, productFilter, contractFilter, statusFilter]);

  async function refreshRelatedStockAndContracts() {
    try {
      const [poolRes, contractsRes] = await Promise.all([
        fetch("/api/admin/key-pool?status=in_stock"),
        fetch("/api/admin/contracts"),
      ]);
      if (poolRes.ok) {
        const poolJson = (await poolRes.json()) as { data?: KeyPoolListItem[] };
        if (poolJson.data) setInStockPool(poolJson.data);
      }
      if (contractsRes.ok) {
        const contractJson = (await contractsRes.json()) as {
          data?: ContractListItem[];
        };
        if (contractJson.data) setContracts(contractJson.data);
      }
    } catch {
      // Non-blocking background sync
    }
  }

  async function handleCopy(keyCode: string) {
    try {
      await navigator.clipboard.writeText(keyCode);
      toast.success("Đã sao chép mã License Key.");
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  }

  function handleExportCsv() {
    downloadCustomerKeysCsv(filteredKeys);
    toast.success(`Đã xuất ${filteredKeys.length} bản quyền ra file Excel/CSV.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="inline-flex items-center gap-1.5 text-[22px] font-bold tracking-tight text-slate-900">
          <span>Danh sách Key Khách hàng</span>
          <InfoTooltip content="Quản lý toàn bộ mã bản quyền CIC đã bàn giao, rút kho FIFO theo từng dòng hợp đồng, theo dõi phân bổ máy trạm và thu hồi khi cần." />
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary-cic inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Xuất Excel</span>
          </button>
          {canManage ? (
            <button
              type="button"
              onClick={() => setIssueOpen(true)}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Cấp Key / Rút kho</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Đang cấp hiệu lực</span>
            <KeyRound className="h-4 w-4 text-brand-500" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.activeTotal}
          </div>
          <div className="mt-1 text-[12px] text-slate-500">Không tính mã đã thu hồi</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Đang hoạt động</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.activated}
          </div>
          <div className="mt-1 text-[12px] text-emerald-700">Đã kích hoạt hợp lệ</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Sắp hạn / Hết hạn</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.expiringOrExpired}
          </div>
          <div className="mt-1 text-[12px] text-amber-700">Cần theo dõi gia hạn</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Chưa khai báo máy</span>
            <MonitorOff className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.unassignedPc}
          </div>
          <div className="mt-1 text-[12px] text-slate-500">Chờ IT khách điền tên máy</div>
        </div>
      </div>

      {/* Filter Bar + Grid */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 p-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã Key, khách hàng, MST, tên máy, MAC, người dùng..."
              className="input-cic pl-9"
            />
          </div>
          <select
            aria-label="Lọc theo sản phẩm"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="input-cic w-full sm:w-48"
          >
            <option value="all">Tất cả sản phẩm</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc theo hợp đồng"
            value={contractFilter}
            onChange={(e) => setContractFilter(e.target.value)}
            className="input-cic w-full sm:w-48"
          >
            <option value="all">Tất cả hợp đồng</option>
            <option value="none">Cấp lẻ / Demo (Không HĐ)</option>
            {contracts.map((c) => (
              <option key={c.contract.id} value={c.contract.id}>
                {c.contract.contractCode}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc theo trạng thái bản quyền"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as LicenseVendorStatus | "all")
            }
            className="input-cic w-full sm:w-40"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="initialized">Chưa kích hoạt</option>
            <option value="activated">Đang hoạt động</option>
            <option value="expiring_soon">Sắp hết hạn</option>
            <option value="expired">Đã hết hạn</option>
            <option value="revoked">Đã thu hồi</option>
          </select>
        </div>

        {filteredKeys.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-slate-500">
            Không có bản quyền nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th">Mã Key &amp; Sản phẩm</th>
                    <th className="cic-grid-th">Khách hàng / Hợp đồng</th>
                    <th className="cic-grid-th">Máy trạm (IT khai báo)</th>
                    <th className="cic-grid-th">Thời hạn</th>
                    <th className="cic-grid-th">Trạng thái</th>
                    <th className="cic-grid-th w-[90px] text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {filteredKeys.map((row) => (
                    <tr key={row.key.id} className="hover:bg-slate-50/70">
                      <td className="cic-grid-cell">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {row.key.keyCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(row.key.keyCode)}
                            aria-label="Sao chép mã Key"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                        <div className="text-[12px] text-slate-500">
                          {row.productName}
                          {row.key.version ? ` · v${row.key.version}` : ""}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <div className="max-w-[230px] truncate font-medium text-slate-900">
                          {row.companyName}
                        </div>
                        <div className="text-[12px] text-slate-500">
                          {row.contractCode ?? "Cấp lẻ / Demo"} · MST {row.taxCode}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        {row.key.pcName || row.key.endUserName ? (
                          <>
                            <div className="text-[12.5px] font-medium text-slate-800">
                              {[row.key.pcName, row.key.endUserName]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                            <div className="text-[11.5px] text-slate-500">
                              {row.key.macAddress ?? row.key.department ?? "—"}
                            </div>
                          </>
                        ) : (
                          <span className="text-[12px] text-slate-400">Chưa gán máy</span>
                        )}
                      </td>
                      <td className="cic-grid-cell text-[12.5px] text-slate-700">
                        <div>
                          {row.key.expiredAt ? formatKeyDate(row.key.expiredAt) : "Vĩnh viễn"}
                        </div>
                        <div className="text-[11.5px] text-slate-400">
                          Cấp: {formatKeyDate(row.key.issuedAt)}
                        </div>
                      </td>
                      <td className="cic-grid-cell">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${VENDOR_BADGE_CLASS[row.key.vendorStatus]}`}
                        >
                          {VENDOR_STATUS_LABELS[row.key.vendorStatus]}
                        </span>
                      </td>
                      <td className="cic-grid-cell text-right">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(row)}
                          aria-label="Xem chi tiết Key"
                          title="Xem chi tiết Key"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredKeys.map((row) => (
                <div key={row.key.id} className="space-y-2 p-3.5 tabular-nums">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="break-all text-[13px] font-semibold text-slate-900">
                        {row.key.keyCode}
                      </div>
                      <div className="text-[12px] text-slate-600">{row.productName}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${VENDOR_BADGE_CLASS[row.key.vendorStatus]}`}
                    >
                      {VENDOR_STATUS_LABELS[row.key.vendorStatus]}
                    </span>
                  </div>
                  <div className="text-[12px] text-slate-700">{row.companyName}</div>
                  <div className="text-[12px] text-slate-500">
                    {row.contractCode ?? "Cấp lẻ / Demo"} · Hạn:{" "}
                    {row.key.expiredAt ? formatKeyDate(row.key.expiredAt) : "Vĩnh viễn"}
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(row)}
                      className="btn-secondary-cic h-8 px-3 text-[12px]"
                    >
                      Xem chi tiết &amp; Phân bổ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <IssueCustomerKeysDrawer
        open={issueOpen}
        onOpenChange={setIssueOpen}
        customers={customers}
        contracts={contracts}
        products={products}
        inStockPool={inStockPool}
        licenseTypeOptions={licenseTypeOptions}
        onIssued={(created) => {
          setKeys((prev) => [...created, ...prev]);
          void refreshRelatedStockAndContracts();
        }}
      />

      <CustomerKeyDetailDrawer
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        target={detailTarget}
        canManage={canManage}
        onUpdated={(updated) => {
          setKeys((prev) => prev.map((r) => (r.key.id === updated.key.id ? updated : r)));
        }}
        onRevoked={(updated) => {
          setKeys((prev) => prev.map((r) => (r.key.id === updated.key.id ? updated : r)));
          void refreshRelatedStockAndContracts();
        }}
      />
    </div>
  );
}

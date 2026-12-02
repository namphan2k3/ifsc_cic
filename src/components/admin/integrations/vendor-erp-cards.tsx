"use client";

import * as React from "react";
import {
  Building2,
  Loader2,
  Play,
  PlugZap,
  Save,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type {
  CicErpPublicConfig,
  VendorApiPublicConfig,
} from "@/features/system-settings/schema";
import type { IntegrationSyncLog } from "@/features/integration-sync-logs/schema";

interface VendorErpCardsProps {
  vendorApi: VendorApiPublicConfig;
  cicErp: CicErpPublicConfig;
  onVendorApiUpdated: (next: VendorApiPublicConfig) => void;
  onCicErpUpdated: (next: CicErpPublicConfig) => void;
  onSyncTriggered: (syncLog: IntegrationSyncLog) => void;
}

export function VendorErpCards({
  vendorApi,
  cicErp,
  onVendorApiUpdated,
  onCicErpUpdated,
  onSyncTriggered,
}: VendorErpCardsProps) {
  // Optional Vendor OpenAPI state (`BD-18`: off by default)
  const [vEnabled, setVEnabled] = React.useState(vendorApi.enabled);
  const [vMode, setVMode] = React.useState<"sandbox" | "live">(vendorApi.mode);
  const [vBaseUrl, setVBaseUrl] = React.useState(vendorApi.baseUrl);
  const [vKeyId, setVKeyId] = React.useState("");
  const [vKeySecret, setVKeySecret] = React.useState("");
  const [vSaving, setVSaving] = React.useState(false);
  const [vTesting, setVTesting] = React.useState(false);
  const [vSyncing, setVSyncing] = React.useState(false);

  // CIC ERP Phase 6 state
  const [eEnabled, setEEnabled] = React.useState(cicErp.enabled);
  const [eApiUrl, setEApiUrl] = React.useState(cicErp.apiUrl);
  const [eToken, setEToken] = React.useState("");
  const [eInterval, setEInterval] = React.useState(String(cicErp.syncIntervalMinutes));
  const [eSaving, setESaving] = React.useState(false);

  async function handleSaveVendorApi(e: React.FormEvent) {
    e.preventDefault();
    if (vSaving) return;
    setVSaving(true);
    try {
      const res = await fetch("/api/admin/integrations/vendor-api", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: vEnabled,
          mode: vMode,
          baseUrl: vBaseUrl,
          accessKeyId: vKeyId.trim() ? vKeyId.trim() : undefined,
          accessKeySecret: vKeySecret.trim() ? vKeySecret.trim() : undefined,
        }),
      });
      const json = (await res.json()) as {
        data?: VendorApiPublicConfig;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu cấu hình OpenAPI hãng.");
        return;
      }
      onVendorApiUpdated(json.data);
      setVKeyId("");
      setVKeySecret("");
      toast.success("Đã lưu cấu hình Cổng OpenAPI hãng.");
    } catch {
      toast.error("Lỗi kết nối khi lưu cấu hình OpenAPI hãng.");
    } finally {
      setVSaving(false);
    }
  }

  async function handleTestVendorApi() {
    if (vTesting) return;
    setVTesting(true);
    try {
      const res = await fetch("/api/admin/integrations/vendor-api/test", {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: { ok: boolean; latencyMs: number; message: string };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Kiểm tra kết nối OpenAPI hãng thất bại.");
        return;
      }
      if (json.data.ok) {
        toast.success(`${json.data.message} (${json.data.latencyMs} ms)`);
      } else {
        toast.error(json.data.message);
      }
    } catch {
      toast.error("Lỗi mạng khi kiểm tra kết nối OpenAPI hãng.");
    } finally {
      setVTesting(false);
    }
  }

  async function handleRunVendorSync() {
    if (vSyncing) return;
    setVSyncing(true);
    try {
      const res = await fetch("/api/admin/integrations/run-vendor-sync", {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: IntegrationSyncLog;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể khởi chạy đồng bộ hạn.");
        return;
      }
      onSyncTriggered(json.data);
      toast.success(
        "Đã tiếp nhận tác vụ đồng bộ hạn bản quyền (chạy nền, tự động cập nhật bảng lịch sử).",
      );
    } catch {
      toast.error("Lỗi mạng khi khởi chạy đồng bộ.");
    } finally {
      setVSyncing(false);
    }
  }

  async function handleSaveCicErp(e: React.FormEvent) {
    e.preventDefault();
    if (eSaving) return;
    setESaving(true);
    try {
      const res = await fetch("/api/admin/integrations/cic-erp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: eEnabled,
          apiUrl: eApiUrl,
          readOnlyToken: eToken.trim() ? eToken.trim() : undefined,
          syncIntervalMinutes: Number(eInterval) || 60,
        }),
      });
      const json = (await res.json()) as {
        data?: CicErpPublicConfig;
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể lưu cấu hình CIC ERP.");
        return;
      }
      onCicErpUpdated(json.data);
      setEToken("");
      toast.success("Đã lưu cấu hình kết nối CIC ERP.");
    } catch {
      toast.error("Lỗi kết nối khi lưu cấu hình CIC ERP.");
    } finally {
      setESaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Khối 2: Cổng OpenAPI Hãng (Tùy chọn - Tắt mặc định theo BD-18) */}
      <section
        className="cic-surface-card flex flex-col justify-between space-y-4 p-4 sm:p-5"
        data-testid="vendor-api-config-card"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <PlugZap className="h-4 w-4 text-brand-600" strokeWidth={1.75} />
              <h2 className="text-[15px] font-bold text-slate-900">
                Cổng OpenAPI Hãng (Tùy chọn)
              </h2>
              <InfoTooltip content="Tắt mặc định để hệ thống vận hành độc lập 100% theo ngày bàn giao + số tháng gói. Chỉ bật khi đối tác/hãng phần mềm cung cấp cổng OpenAPI kiểm tra trạng thái Serial Key." />
            </div>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                vEnabled
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {vEnabled ? "Đang bật" : "Đang tắt (Độc lập)"}
            </span>
          </div>

          <form
            id="vendor-api-form"
            onSubmit={handleSaveVendorApi}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={vEnabled}
                  onChange={(e) => setVEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  data-testid="vendor-api-enabled-toggle"
                />
                <span>Bật đồng bộ OpenAPI hãng</span>
              </label>

              <select
                value={vMode}
                onChange={(e) => setVMode(e.target.value as "sandbox" | "live")}
                className="input-cic h-8 w-44 text-xs"
                aria-label="Chế độ OpenAPI"
              >
                <option value="sandbox">Sandbox (Mô phỏng)</option>
                <option value="live">Live (API thật)</option>
              </select>
            </div>

            <div>
              <label htmlFor="vendor-base-url" className="label-cic">
                Endpoint Base URL
              </label>
              <input
                id="vendor-base-url"
                type="url"
                value={vBaseUrl}
                onChange={(e) => setVBaseUrl(e.target.value)}
                placeholder="https://openapi.vendor-partner.example/v1"
                className="input-cic"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="vendor-key-id" className="label-cic">
                  Access Key ID
                </label>
                <input
                  id="vendor-key-id"
                  type="text"
                  value={vKeyId}
                  onChange={(e) => setVKeyId(e.target.value)}
                  placeholder={
                    vendorApi.hasAccessKeyIdConfigured
                      ? `Đã lưu (${vendorApi.accessKeyIdMasked})`
                      : "Để trống nếu chưa dùng"
                  }
                  className="input-cic"
                  data-testid="vendor-key-id-input"
                />
              </div>

              <div>
                <label htmlFor="vendor-key-secret" className="label-cic">
                  Access Key Secret
                </label>
                <input
                  id="vendor-key-secret"
                  type="password"
                  autoComplete="new-password"
                  value={vKeySecret}
                  onChange={(e) => setVKeySecret(e.target.value)}
                  placeholder={
                    vendorApi.hasAccessKeySecretConfigured
                      ? `Đã lưu (${vendorApi.accessKeySecretMasked})`
                      : "Để trống nếu chưa dùng"
                  }
                  className="input-cic"
                  data-testid="vendor-key-secret-input"
                />
              </div>
            </div>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTestVendorApi()}
              disabled={vTesting}
              className="btn-secondary-cic h-9 px-3 text-xs"
              data-testid="test-vendor-api-btn"
            >
              {vTesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wifi className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>Kiểm tra</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRunVendorSync()}
              disabled={vSyncing}
              className="btn-secondary-cic h-9 px-3 text-xs"
              data-testid="run-vendor-sync-btn"
            >
              {vSyncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 text-brand-600" strokeWidth={1.75} />
              )}
              <span>Chạy đồng bộ hạn</span>
            </button>
          </div>

          <button
            type="submit"
            form="vendor-api-form"
            disabled={vSaving}
            className="btn-primary-cic h-9 px-3.5 text-xs"
            data-testid="save-vendor-api-btn"
          >
            {vSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Lưu cấu hình</span>
          </button>
        </div>
      </section>

      {/* Khối 3: Kết nối CIC ERP (Chờ sẵn Phase 6) */}
      <section
        className="cic-surface-card flex flex-col justify-between space-y-4 p-4 sm:p-5"
        data-testid="cic-erp-config-card"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-brand-600" strokeWidth={1.75} />
              <h2 className="text-[15px] font-bold text-slate-900">
                Kết nối CIC ERP (Chờ sẵn Phase 6)
              </h2>
              <InfoTooltip content="Lưu sẵn cấu hình kết nối đọc (Read-only) tới CIC ERP để đồng bộ Hợp đồng & Khách hàng theo MST ở Phase 6. Khi tắt, hệ thống hoạt động hoàn toàn độc lập." />
            </div>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                eEnabled
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {eEnabled ? "Sẵn sàng kết nối ERP" : "Chế độ Độc lập"}
            </span>
          </div>

          <form
            id="cic-erp-form"
            onSubmit={handleSaveCicErp}
            className="space-y-3"
          >
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={eEnabled}
                  onChange={(e) => setEEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  data-testid="cic-erp-enabled-toggle"
                />
                <span>Kích hoạt cầu nối CIC ERP (Phase 6)</span>
              </label>
            </div>

            <div>
              <label htmlFor="erp-api-url" className="label-cic">
                CIC ERP API Endpoint
              </label>
              <input
                id="erp-api-url"
                type="url"
                value={eApiUrl}
                onChange={(e) => setEApiUrl(e.target.value)}
                placeholder="https://erp.cic.com.vn/api/v1/software-contracts"
                className="input-cic"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="erp-token" className="label-cic">
                  Read-only Bearer Token
                </label>
                <input
                  id="erp-token"
                  type="password"
                  autoComplete="new-password"
                  value={eToken}
                  onChange={(e) => setEToken(e.target.value)}
                  placeholder={
                    cicErp.hasTokenConfigured
                      ? `Đã lưu (${cicErp.readOnlyTokenMasked})`
                      : "Token đọc chỉ cấp quyền GET..."
                  }
                  className="input-cic"
                  data-testid="cic-erp-token-input"
                />
              </div>

              <div>
                <label htmlFor="erp-interval" className="label-cic">
                  Chu kỳ (phút)
                </label>
                <input
                  id="erp-interval"
                  type="number"
                  min={15}
                  max={1440}
                  value={eInterval}
                  onChange={(e) => setEInterval(e.target.value)}
                  className="input-cic tabular-nums"
                />
              </div>
            </div>
          </form>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="text-[11.5px] text-slate-400">
            Đồng bộ Hợp đồng ERP mở ở Phase 6
          </span>
          <button
            type="submit"
            form="cic-erp-form"
            disabled={eSaving}
            className="btn-primary-cic h-9 px-3.5 text-xs"
            data-testid="save-cic-erp-btn"
          >
            {eSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Lưu cấu hình ERP</span>
          </button>
        </div>
      </section>
    </div>
  );
}

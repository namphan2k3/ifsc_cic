"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  VENDOR_STATUS_LABELS,
  type LicenseKeyListItem,
} from "@/features/license-keys/schema";
import type { KeyCheckLog } from "@/features/key-check-logs/schema";
import { VENDOR_BADGE_CLASS } from "./customer-keys-helpers";

interface CustomerKeyCheckHistoryTabProps {
  target: LicenseKeyListItem;
  canManage: boolean;
  vendorApiEnabled?: boolean;
  onUpdated: (updated: LicenseKeyListItem) => void;
}

const TECHNICAL_FIELD_LABELS: ReadonlyArray<{ key: string; label: string }> = [
  { key: "serialNumber", label: "Serial Number" },
  { key: "status", label: "Trạng thái hãng" },
  { key: "productCode", label: "Mã sản phẩm hãng" },
  { key: "versionCode", label: "Phiên bản (Version)" },
  { key: "licenseType", label: "Kiểu bản quyền" },
  { key: "encryptionType", label: "Kiểu mã hóa / Khóa" },
  { key: "nodeCount", label: "Số Node / Máy" },
  { key: "activationCount", label: "Số lần đã kích hoạt" },
  { key: "maxActivationCount", label: "Giới hạn kích hoạt" },
  { key: "servicePeriod", label: "Chu kỳ dịch vụ" },
  { key: "inventoryArchiveCode", label: "Mã kho phân phối" },
  { key: "languageCodes", label: "Ngôn ngữ hỗ trợ" },
  { key: "freeUpgrade", label: "Nâng cấp miễn phí" },
  { key: "downwardToVersion", label: "Hạ phiên bản tới" },
  { key: "remainderYears", label: "Số năm còn lại" },
  { key: "distributorName", label: "Đơn vị phân phối" },
  { key: "createTime", label: "Ngày tạo trên hãng" },
  { key: "firstActiveTime", label: "Kích hoạt lần đầu" },
  { key: "invalidTime", label: "Ngày hết hạn hãng" },
  { key: "lastOnlineTime", label: "Online gần nhất" },
];

function formatDateTimeVn(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatTechnicalValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (
    typeof value === "string" &&
    (key.endsWith("Time") || key.endsWith("At")) &&
    value.includes("T")
  ) {
    return formatDateTimeVn(value);
  }
  return String(value);
}

export function CustomerKeyCheckHistoryTab({
  target,
  canManage,
  vendorApiEnabled = true,
  onUpdated,
}: CustomerKeyCheckHistoryTabProps) {
  const [logs, setLogs] = React.useState<KeyCheckLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [checking, setChecking] = React.useState(false);
  const [expandedLogId, setExpandedLogId] = React.useState<string | null>(null);
  const [showRawJson, setShowRawJson] = React.useState(false);

  const isVendorApi = target.expiryMode === "vendor_api";
  const isRevoked = target.key.vendorStatus === "revoked";
  const canCheckNow = canManage && vendorApiEnabled && isVendorApi && !isRevoked;

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/admin/customer-keys/${target.key.id}/check-logs`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((json: { data?: KeyCheckLog[] }) => {
        if (cancelled) return;
        const list = json.data ?? [];
        setLogs(list);
        setExpandedLogId(list[0]?.id ?? null);
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target.key.id]);

  async function handleCheckNow() {
    if (!canCheckNow || checking) return;
    setChecking(true);
    try {
      const res = await fetch(
        `/api/admin/customer-keys/${target.key.id}/check-vendor`,
        { method: "POST" },
      );
      const json = (await res.json()) as {
        data?: {
          keyItem: LicenseKeyListItem;
          checkLog: KeyCheckLog;
          ok: boolean;
          changed: boolean;
          errorMessage: string | null;
          latencyMs: number;
        };
        error?: string;
      };

      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể kiểm tra OpenAPI hãng.");
        return;
      }

      onUpdated(json.data.keyItem);
      setLogs((prev) => [json.data!.checkLog, ...prev]);
      setExpandedLogId(json.data.checkLog.id);

      if (json.data.ok) {
        toast.success(
          json.data.changed
            ? `Đã đồng bộ hãng thành công (${json.data.latencyMs}ms) — Trạng thái/hạn đã cập nhật.`
            : `Đã kiểm tra hãng thành công (${json.data.latencyMs}ms) — Không có thay đổi.`,
        );
      } else {
        toast.error(
          json.data.errorMessage ?? "OpenAPI hãng phản hồi lỗi, đã lưu nhật ký lỗi.",
        );
      }
    } catch {
      toast.error("Lỗi kết nối mạng khi gọi kiểm tra OpenAPI hãng.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-4" data-testid="vendor-check-history-tab">
      {/* Status & Manual Check Trigger Card */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <History className="h-4 w-4 text-slate-500" strokeWidth={1.75} />
            <span>Đối chiếu trạng thái qua OpenAPI hãng</span>
            <InfoTooltip content="Tính năng tùy chọn: chỉ áp dụng khi bật tích hợp OpenAPI hãng trong Kết nối & Cấu hình và sản phẩm thuộc nhóm đồng bộ OpenAPI. Nếu không dùng API hãng, hệ thống vận hành hoàn toàn theo ngày hạn chốt lúc bàn giao." />
          </div>

          <button
            type="button"
            onClick={handleCheckNow}
            disabled={!canCheckNow || checking}
            data-testid="check-vendor-now-btn"
            className="btn-primary-cic h-8 px-3 text-xs"
          >
            {checking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{checking ? "Đang truy vấn..." : "Kiểm tra hãng ngay"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-3 tabular-nums">
          <div>
            <span className="text-slate-400">Cơ chế: </span>
            <span className="font-semibold text-slate-800">
              {target.expiryMode === "vendor_api"
                ? "OpenAPI hãng"
                : target.expiryMode === "fixed_months"
                  ? "Theo gói hợp đồng"
                  : "Vĩnh viễn"}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Trạng thái: </span>
            <span
              className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${VENDOR_BADGE_CLASS[target.key.vendorStatus]}`}
            >
              {VENDOR_STATUS_LABELS[target.key.vendorStatus]}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Kiểm tra cuối: </span>
            <span className="font-medium text-slate-700">
              {formatDateTimeVn(target.key.lastCheckedAt)}
            </span>
          </div>
        </div>

        {!vendorApiEnabled ? (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            Tích hợp OpenAPI hãng hiện đang <strong>Tắt</strong> trong Kết nối &amp; Cấu hình. Hệ thống đang vận hành hoàn toàn độc lập theo ngày hạn nội bộ.
          </div>
        ) : !isVendorApi ? (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            Sản phẩm này dùng cơ chế tính hạn nội bộ (không kết nối OpenAPI hãng).
          </div>
        ) : isRevoked ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            Key đã thu hồi nên không thể truy vấn OpenAPI hãng.
          </div>
        ) : null}
      </div>

      {/* Check History List & 20+ Technical Fields Inspector */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Đang tải lịch sử kiểm tra hãng...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center text-[13px] text-slate-500">
          Chưa có phiên kiểm tra OpenAPI hãng nào được ghi nhận cho Key này.
        </div>
      ) : (
        <div className="space-y-3" data-testid="vendor-check-logs-list">
          {logs.map((log, index) => {
            const isExpanded = expandedLogId === log.id;
            const isError = log.vendorStatus === "error";
            const errorMsg =
              typeof log.rawPayload._errorMessage === "string"
                ? log.rawPayload._errorMessage
                : null;
            const latency =
              typeof log.rawPayload._latencyMs === "number"
                ? `${log.rawPayload._latencyMs}ms`
                : null;
            const fieldsToRender = TECHNICAL_FIELD_LABELS.filter(
              (item) => item.key in log.rawPayload,
            );

            return (
              <div
                key={log.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedLogId(isExpanded ? null : log.id)
                  }
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {isError ? (
                      <AlertCircle
                        className="h-4 w-4 shrink-0 text-rose-500"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-500"
                        strokeWidth={1.75}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatDateTimeVn(log.checkedAt)}
                        </span>
                        {index === 0 ? (
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                            Mới nhất
                          </span>
                        ) : null}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${
                            log.vendorStatus === "error"
                              ? "bg-rose-50 text-rose-700"
                              : VENDOR_BADGE_CLASS[log.vendorStatus]
                          }`}
                        >
                          {log.vendorStatus === "error"
                            ? "Lỗi kết nối"
                            : VENDOR_STATUS_LABELS[log.vendorStatus]}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Thực hiện: {log.checkedBy ?? "Hệ thống"}
                        {latency ? ` · ${latency}` : ""}
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {isExpanded ? (
                  <div className="border-t border-slate-100 bg-slate-50/60 p-3.5 space-y-3">
                    {errorMsg ? (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {errorMsg}
                      </div>
                    ) : null}

                    {fieldsToRender.length > 0 ? (
                      <div
                        className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2 tabular-nums"
                        data-testid="vendor-technical-fields"
                      >
                        {fieldsToRender.map((field) => (
                          <div
                            key={field.key}
                            className="flex items-baseline justify-between gap-2 border-b border-slate-200/60 pb-1"
                          >
                            <span className="text-slate-400">{field.label}</span>
                            <span className="text-right font-medium text-slate-800">
                              {formatTechnicalValue(
                                field.key,
                                log.rawPayload[field.key],
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowRawJson((prev) => !prev)}
                        className="text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        {showRawJson ? "Ẩn dữ liệu JSON gốc" : "Xem JSON gốc từ hãng"}
                      </button>
                    </div>

                    {showRawJson ? (
                      <pre className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-[11px] text-slate-700">
                        {JSON.stringify(log.rawPayload, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

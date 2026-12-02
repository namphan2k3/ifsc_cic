"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, History } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type {
  CicErpPublicConfig,
  SmtpPublicConfig,
  VendorApiPublicConfig,
} from "@/features/system-settings/schema";
import type { IntegrationSyncLog } from "@/features/integration-sync-logs/schema";
import { SmtpConfigCard } from "./smtp-config-card";
import { VendorErpCards } from "./vendor-erp-cards";
import { SyncLogsCard } from "./sync-logs-card";

interface AdminIntegrationsClientProps {
  initialSmtp: SmtpPublicConfig;
  initialVendorApi: VendorApiPublicConfig;
  initialCicErp: CicErpPublicConfig;
  initialSyncLogs: IntegrationSyncLog[];
  defaultTestEmail: string;
}

export function AdminIntegrationsClient({
  initialSmtp,
  initialVendorApi,
  initialCicErp,
  initialSyncLogs,
  defaultTestEmail,
}: AdminIntegrationsClientProps) {
  const [smtp, setSmtp] = React.useState(initialSmtp);
  const [vendorApi, setVendorApi] = React.useState(initialVendorApi);
  const [cicErp, setCicErp] = React.useState(initialCicErp);
  const [syncLogs, setSyncLogs] = React.useState(initialSyncLogs);
  const [refreshingLogs, setRefreshingLogs] = React.useState(false);

  const hasRunningSync = syncLogs.some((row) => row.status === "running");

  const fetchSyncLogs = React.useCallback(async () => {
    setRefreshingLogs(true);
    try {
      const res = await fetch("/api/admin/integrations/sync-logs?limit=20", {
        cache: "no-store",
      });
      const json = (await res.json()) as { data?: IntegrationSyncLog[] };
      if (res.ok && json.data) {
        setSyncLogs(json.data);
      }
    } finally {
      setRefreshingLogs(false);
    }
  }, []);

  React.useEffect(() => {
    if (!hasRunningSync) return;
    const timer = setInterval(() => {
      void fetchSyncLogs();
    }, 1500);
    return () => clearInterval(timer);
  }, [hasRunningSync, fetchSyncLogs]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="cic-page-title inline-flex items-center gap-1.5">
          <span>Kết nối &amp; Tích hợp Hệ thống</span>
          <InfoTooltip content="Quản trị tập trung máy chủ Email SMTP, cổng OpenAPI hãng (tùy chọn, tắt mặc định), cầu nối CIC ERP (Phase 6) và theo dõi lịch sử chạy đồng bộ. Mọi khóa bí mật được mã hóa AES-256-GCM." />
        </h1>

        <Link
          href="/admin/audit-logs"
          className="btn-secondary-cic"
          data-testid="goto-audit-logs-link"
        >
          <History className="h-4 w-4 text-brand-600" strokeWidth={1.75} />
          <span>Xem Nhật ký Audit</span>
        </Link>
      </div>

      {/* BR-5.3.5 Go-Live Safety Banner when Test Redirect Email is active */}
      {smtp.testRedirectEmail ? (
        <div
          role="status"
          data-testid="test-redirect-warning-banner"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            strokeWidth={1.75}
          />
          <div>
            <strong>Chế độ Chuyển hướng Email Kiểm thử đang BẬT</strong> — Mọi email khách hàng (bao gồm cả mã OTP Portal) đang được chuyển về{" "}
            <strong>{smtp.testRedirectEmail}</strong>. Hãy xóa trường này trước khi Go-Live Production.
          </div>
        </div>
      ) : null}

      <SmtpConfigCard
        config={smtp}
        defaultTestEmail={defaultTestEmail}
        onUpdated={setSmtp}
      />

      <VendorErpCards
        vendorApi={vendorApi}
        cicErp={cicErp}
        onVendorApiUpdated={setVendorApi}
        onCicErpUpdated={setCicErp}
        onSyncTriggered={(created) => {
          setSyncLogs((prev) => [created, ...prev.slice(0, 19)]);
        }}
      />

      <SyncLogsCard
        logs={syncLogs}
        refreshing={refreshingLogs}
        onRefresh={() => void fetchSyncLogs()}
      />
    </div>
  );
}

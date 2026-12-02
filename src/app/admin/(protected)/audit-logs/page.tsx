import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { auditLogsService } from "@/features/audit-logs/service";
import { AdminAuditLogsClient } from "@/components/admin/audit-logs/admin-audit-logs-client";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const session = await getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin") redirect("/admin");

  const logs = await auditLogsService.listAuditLogs({ limit: 300 });
  return <AdminAuditLogsClient initialLogs={logs} />;
}

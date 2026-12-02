import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { systemSettingsService } from "@/features/system-settings/service";
import { integrationSyncLogsService } from "@/features/integration-sync-logs/service";
import { adminUsersService } from "@/features/admin-users/service";
import { AdminIntegrationsClient } from "@/components/admin/integrations/admin-integrations-client";

export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  const session = await getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin") redirect("/admin");

  const [smtp, vendorApi, cicErp, syncLogs, users] = await Promise.all([
    systemSettingsService.getPublicSmtpConfig(),
    systemSettingsService.getPublicVendorApiConfig(),
    systemSettingsService.getPublicCicErpConfig(),
    integrationSyncLogsService.listSyncLogs(undefined, 20),
    adminUsersService.listUsers(),
  ]);

  const currentUser = users.find((u) => u.id === session.sub);

  return (
    <AdminIntegrationsClient
      initialSmtp={smtp}
      initialVendorApi={vendorApi}
      initialCicErp={cicErp}
      initialSyncLogs={syncLogs}
      defaultTestEmail={currentUser?.email ?? smtp.adminNotificationEmail ?? ""}
    />
  );
}

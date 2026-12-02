import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import {
  EmailLogStatusEnum,
  type EmailLogStatus,
} from "@/features/email-logs/schema";
import { emailLogsService } from "@/features/email-logs/service";
import { systemSettingsService } from "@/features/system-settings/service";
import { AdminEmailLogsClient } from "@/components/admin/email-logs/admin-email-logs-client";

export const dynamic = "force-dynamic";

interface AdminEmailLogsPageProps {
  searchParams?: {
    status?: string;
  };
}

export default async function AdminEmailLogsPage({
  searchParams,
}: AdminEmailLogsPageProps) {
  const session = getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin" && session.role !== "license_operator") {
    redirect("/admin");
  }

  const parsedStatus = EmailLogStatusEnum.safeParse(searchParams?.status);
  const initialStatusFilter: EmailLogStatus | "all" = parsedStatus.success
    ? parsedStatus.data
    : "all";

  const [initialLogs, smtpConfig] = await Promise.all([
    emailLogsService.listLogs(),
    systemSettingsService.getPublicSmtpConfig(),
  ]);

  return (
    <AdminEmailLogsClient
      initialLogs={initialLogs}
      initialStatusFilter={initialStatusFilter}
      testRedirectEmail={smtpConfig.testRedirectEmail}
    />
  );
}

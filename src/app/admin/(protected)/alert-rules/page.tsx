import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { alertRulesService } from "@/features/alert-rules/service";
import { emailTemplatesService } from "@/features/email-templates/service";
import { AdminAlertRulesClient } from "@/components/admin/alert-rules/admin-alert-rules-client";

export const dynamic = "force-dynamic";

export default async function AdminAlertRulesPage() {
  const session = getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin") redirect("/admin");

  const [rules, templates] = await Promise.all([
    alertRulesService.listAlertRules(),
    emailTemplatesService.listTemplates(),
  ]);

  return (
    <AdminAlertRulesClient
      initialRules={rules}
      templates={templates}
    />
  );
}

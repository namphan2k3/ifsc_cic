import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { emailTemplatesService } from "@/features/email-templates/service";
import { adminUsersService } from "@/features/admin-users/service";
import { AdminEmailTemplatesClient } from "@/components/admin/email-templates/admin-email-templates-client";

export const dynamic = "force-dynamic";

export default async function AdminEmailTemplatesPage() {
  const session = getServerAdminSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin") redirect("/admin");

  const [templates, users] = await Promise.all([
    emailTemplatesService.listTemplates(),
    adminUsersService.listUsers(),
  ]);
  const adminUser = users.find((u) => u.id === session.sub);

  return (
    <AdminEmailTemplatesClient
      initialTemplates={templates}
      defaultTestEmail={adminUser?.email ?? ""}
    />
  );
}

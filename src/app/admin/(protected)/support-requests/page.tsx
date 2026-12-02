import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { supportRequestsService } from "@/features/support-requests/service";
import { AdminSupportRequestsClient } from "@/components/admin/support-requests/admin-support-requests-client";

export const dynamic = "force-dynamic";

export default async function AdminSupportRequestsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const initialItems = await supportRequestsService.listAdminTickets(session);

  return <AdminSupportRequestsClient initialItems={initialItems} />;
}

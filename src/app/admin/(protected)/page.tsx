import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { adminDashboardService } from "@/features/admin-dashboard/service";
import { AdminDashboardClient } from "@/components/admin/dashboard/admin-dashboard-client";

export const dynamic = "force-dynamic";

export default async function AdminDashboardOverviewPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const initialData = await adminDashboardService.getDashboardOverview(session);

  return <AdminDashboardClient initialData={initialData} />;
}

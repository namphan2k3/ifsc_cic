import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { catalogsService } from "@/features/catalogs/service";
import { AdminCatalogsClient } from "@/components/admin/catalogs/admin-catalogs-client";

export default async function AdminCatalogsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const items = await catalogsService.listCatalogs();
  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return <AdminCatalogsClient initialItems={items} canManage={canManage} />;
}

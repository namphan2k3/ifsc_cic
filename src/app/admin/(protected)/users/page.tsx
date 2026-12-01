import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { adminUsersService } from "@/features/admin-users/service";
import { AdminUsersClient } from "@/components/admin/users/admin-users-client";

export default async function AdminUsersManagementPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.role !== "super_admin") {
    redirect("/admin");
  }

  const users = await adminUsersService.listUsers();
  return <AdminUsersClient initialUsers={users} currentAdminId={session.sub} />;
}

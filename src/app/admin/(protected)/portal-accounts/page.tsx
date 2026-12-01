import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { customerContactsService } from "@/features/customer-contacts/service";
import { customersService } from "@/features/customers/service";
import { AdminPortalAccountsClient } from "@/components/admin/portal-accounts/admin-portal-accounts-client";

export default async function AdminPortalAccountsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [accounts, customers] = await Promise.all([
    customerContactsService.listPortalAccounts(),
    customersService.listCustomers(),
  ]);

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return (
    <AdminPortalAccountsClient
      initialAccounts={accounts}
      customers={customers}
      canManage={canManage}
    />
  );
}

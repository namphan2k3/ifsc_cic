import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { customerContactsService } from "@/features/customer-contacts/service";
import { customersService } from "@/features/customers/service";
import { AdminPortalAccountsClient } from "@/components/admin/portal-accounts/admin-portal-accounts-client";

export default async function AdminPortalAccountsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [rawAccounts, rawCustomers, visibleIds] = await Promise.all([
    customerContactsService.listPortalAccounts(),
    customersService.listCustomers(),
    resolveAdminVisibleCustomerIds(session),
  ]);

  const accounts = filterByCustomerScope(
    rawAccounts,
    visibleIds,
    (row) => row.contact.customerId,
  );
  const customers = filterByCustomerScope(rawCustomers, visibleIds, (c) => c.id);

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

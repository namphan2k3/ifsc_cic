import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { customersService } from "@/features/customers/service";
import { customerContactsService } from "@/features/customer-contacts/service";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import { AdminCustomersClient } from "@/components/admin/customers/admin-customers-client";

export default async function AdminCustomersPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const customers = await customersService.listCustomers();
  const contactEntries = await Promise.all(
    customers.map(async (c) => [
      c.id,
      await customerContactsService.listContactsByCustomerId(c.id),
    ] as const),
  );
  const contactsByCustomer: Record<string, CustomerContact[]> =
    Object.fromEntries(contactEntries);

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return (
    <AdminCustomersClient
      initialCustomers={customers}
      contactsByCustomer={contactsByCustomer}
      canManage={canManage}
    />
  );
}

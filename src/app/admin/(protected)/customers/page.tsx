import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { customersService } from "@/features/customers/service";
import { customerContactsService } from "@/features/customer-contacts/service";
import { contractsService } from "@/features/contracts/service";
import { licenseKeysService } from "@/features/license-keys/service";
import type { CustomerContact } from "@/features/customer-contacts/schema";
import type { ContractListItem } from "@/features/contracts/schema";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import { AdminCustomersClient } from "@/components/admin/customers/admin-customers-client";

export default async function AdminCustomersPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [rawCustomers, rawContracts, rawKeys, visibleIds] = await Promise.all([
    customersService.listCustomers(),
    contractsService.listContracts(),
    licenseKeysService.listCustomerKeys(),
    resolveAdminVisibleCustomerIds(session),
  ]);

  const customers = filterByCustomerScope(rawCustomers, visibleIds, (c) => c.id);
  const allContracts = filterByCustomerScope(
    rawContracts,
    visibleIds,
    (row) => row.contract.customerId,
  );
  const allKeys = filterByCustomerScope(
    rawKeys,
    visibleIds,
    (row) => row.key.customerId,
  );

  const contactEntries = await Promise.all(
    customers.map(
      async (c) =>
        [c.id, await customerContactsService.listContactsByCustomerId(c.id)] as const,
    ),
  );
  const contactsByCustomer: Record<string, CustomerContact[]> =
    Object.fromEntries(contactEntries);

  const contractsByCustomer: Record<string, ContractListItem[]> = {};
  for (const row of allContracts) {
    const list = contractsByCustomer[row.contract.customerId] ?? [];
    list.push(row);
    contractsByCustomer[row.contract.customerId] = list;
  }

  const keysByCustomer: Record<string, LicenseKeyListItem[]> = {};
  for (const row of allKeys) {
    const list = keysByCustomer[row.key.customerId] ?? [];
    list.push(row);
    keysByCustomer[row.key.customerId] = list;
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return (
    <AdminCustomersClient
      initialCustomers={customers}
      contactsByCustomer={contactsByCustomer}
      contractsByCustomer={contractsByCustomer}
      keysByCustomer={keysByCustomer}
      canManage={canManage}
    />
  );
}

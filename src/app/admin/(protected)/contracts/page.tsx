import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { contractsService } from "@/features/contracts/service";
import { customersService } from "@/features/customers/service";
import { productsService } from "@/features/products/service";
import { AdminContractsClient } from "@/components/admin/contracts/admin-contracts-client";

export default async function AdminContractsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [rawContracts, rawCustomers, products, visibleIds] = await Promise.all([
    contractsService.listContracts(),
    customersService.listCustomers(),
    productsService.listProducts(),
    resolveAdminVisibleCustomerIds(session),
  ]);

  const contracts = filterByCustomerScope(
    rawContracts,
    visibleIds,
    (row) => row.contract.customerId,
  );
  const customers = filterByCustomerScope(rawCustomers, visibleIds, (c) => c.id);

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return (
    <AdminContractsClient
      initialContracts={contracts}
      customers={customers}
      products={products}
      canManage={canManage}
    />
  );
}

import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { contractsService } from "@/features/contracts/service";
import { customersService } from "@/features/customers/service";
import { productsService } from "@/features/products/service";
import { AdminContractsClient } from "@/components/admin/contracts/admin-contracts-client";

export default async function AdminContractsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [contracts, customers, products] = await Promise.all([
    contractsService.listContracts(),
    customersService.listCustomers(),
    productsService.listProducts(),
  ]);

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

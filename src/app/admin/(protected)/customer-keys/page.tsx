import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { licenseKeysService } from "@/features/license-keys/service";
import { customersService } from "@/features/customers/service";
import { contractsService } from "@/features/contracts/service";
import { productsService } from "@/features/products/service";
import { keyPoolService } from "@/features/key-pool/service";
import { catalogsService } from "@/features/catalogs/service";
import { AdminCustomerKeysClient } from "@/components/admin/customer-keys/admin-customer-keys-client";

export default async function AdminCustomerKeysPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  const [initialKeys, customers, contracts, products, inStockPool, licenseTypes] =
    await Promise.all([
      licenseKeysService.listCustomerKeys(),
      customersService.listCustomers(),
      contractsService.listContracts(),
      productsService.listProducts(),
      keyPoolService.listKeyPool({ status: "in_stock" }, { maskKeys: !canManage }),
      catalogsService.listCatalogs({ catalogType: "license_type" }),
    ]);

  return (
    <AdminCustomerKeysClient
      initialKeys={initialKeys}
      customers={customers}
      initialContracts={contracts}
      products={products}
      initialInStockPool={inStockPool}
      licenseTypeOptions={licenseTypes.filter((c) => c.isActive).map((c) => c.name)}
      canManage={canManage}
    />
  );
}

import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { keyPoolService } from "@/features/key-pool/service";
import { productsService } from "@/features/products/service";
import { catalogsService } from "@/features/catalogs/service";
import { AdminKeyPoolClient } from "@/components/admin/key-pool/admin-key-pool-client";

export default async function AdminKeyPoolPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  const [initialItems, products, licenseTypes] = await Promise.all([
    keyPoolService.listKeyPool(undefined, { maskKeys: !canManage }),
    productsService.listProducts(),
    catalogsService.listCatalogs({ catalogType: "license_type" }),
  ]);

  return (
    <AdminKeyPoolClient
      initialItems={initialItems}
      products={products}
      licenseTypeOptions={licenseTypes.filter((c) => c.isActive).map((c) => c.name)}
      canManage={canManage}
    />
  );
}

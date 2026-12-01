import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { productsService } from "@/features/products/service";
import { catalogsService } from "@/features/catalogs/service";
import { AdminProductsClient } from "@/components/admin/products/admin-products-client";

export default async function AdminProductsPage() {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [products, allCatalogs] = await Promise.all([
    productsService.listProducts(),
    catalogsService.listCatalogs(),
  ]);

  const vendors = allCatalogs.filter((c) => c.catalogType === "vendor");
  const categories = allCatalogs.filter((c) => c.catalogType === "software_category");
  const deliveryMethods = allCatalogs.filter((c) => c.catalogType === "delivery_method");
  const durationPresets = allCatalogs.filter((c) => c.catalogType === "duration_preset");

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  return (
    <AdminProductsClient
      initialProducts={products}
      vendors={vendors}
      categories={categories}
      deliveryMethods={deliveryMethods}
      durationPresets={durationPresets}
      canManage={canManage}
    />
  );
}

import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { keyPoolService } from "@/features/key-pool/service";
import { productsService } from "@/features/products/service";
import { catalogsService } from "@/features/catalogs/service";
import { systemSettingsService } from "@/features/system-settings/service";
import { KeyPoolStatusEnum, type KeyPoolStatus } from "@/features/key-pool/schema";
import { AdminKeyPoolClient } from "@/components/admin/key-pool/admin-key-pool-client";

interface AdminKeyPoolPageProps {
  searchParams?: {
    status?: string;
  };
}

export default async function AdminKeyPoolPage({
  searchParams,
}: AdminKeyPoolPageProps) {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  const parsedStatus = KeyPoolStatusEnum.safeParse(searchParams?.status);
  const initialStatusFilter: KeyPoolStatus | "all" = parsedStatus.success
    ? parsedStatus.data
    : "all";

  const [initialItems, products, licenseTypes, vendorConfig] = await Promise.all([
    keyPoolService.listKeyPool(undefined, { maskKeys: !canManage }),
    productsService.listProducts(),
    catalogsService.listCatalogs({ catalogType: "license_type" }),
    systemSettingsService.getPublicVendorApiConfig(),
  ]);

  return (
    <AdminKeyPoolClient
      initialItems={initialItems}
      products={products}
      licenseTypeOptions={licenseTypes.filter((c) => c.isActive).map((c) => c.name)}
      canManage={canManage}
      vendorApiEnabled={vendorConfig.enabled}
      initialStatusFilter={initialStatusFilter}
    />
  );
}

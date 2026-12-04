import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { licenseKeysService } from "@/features/license-keys/service";
import { customersService } from "@/features/customers/service";
import { contractsService } from "@/features/contracts/service";
import { productsService } from "@/features/products/service";
import { keyPoolService } from "@/features/key-pool/service";
import { catalogsService } from "@/features/catalogs/service";
import { customerContactsService } from "@/features/customer-contacts/service";
import { systemSettingsService } from "@/features/system-settings/service";
import {
  LicenseVendorStatusEnum,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import { AdminCustomerKeysClient } from "@/components/admin/customer-keys/admin-customer-keys-client";

interface AdminCustomerKeysPageProps {
  searchParams?: {
    quickHandover?: string;
    contractId?: string;
    status?: string;
    search?: string;
  };
}

export default async function AdminCustomerKeysPage({
  searchParams,
}: AdminCustomerKeysPageProps) {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";

  const parsedStatus = LicenseVendorStatusEnum.safeParse(searchParams?.status);
  const initialStatusFilter: LicenseVendorStatus | "all" = parsedStatus.success
    ? parsedStatus.data
    : "all";
  const initialSearch = searchParams?.search?.trim() ?? "";

  const [
    rawKeys,
    rawCustomers,
    rawContracts,
    products,
    inStockPool,
    licenseTypes,
    rawPortalAccounts,
    vendorConfig,
    visibleIds,
  ] = await Promise.all([
    licenseKeysService.listCustomerKeys(),
    customersService.listCustomers(),
    contractsService.listContracts(),
    productsService.listProducts(),
    keyPoolService.listKeyPool({ status: "in_stock" }, { maskKeys: !canManage }),
    catalogsService.listCatalogs({ catalogType: "license_type" }),
    customerContactsService.listPortalAccounts(),
    systemSettingsService.getPublicVendorApiConfig(),
    resolveAdminVisibleCustomerIds(session),
  ]);

  const initialKeys = filterByCustomerScope(rawKeys, visibleIds, (r) => r.key.customerId);
  const customers = filterByCustomerScope(rawCustomers, visibleIds, (c) => c.id);
  const contracts = filterByCustomerScope(
    rawContracts,
    visibleIds,
    (r) => r.contract.customerId,
  );
  const portalAccounts = filterByCustomerScope(
    rawPortalAccounts,
    visibleIds,
    (r) => r.contact.customerId,
  );

  return (
    <AdminCustomerKeysClient
      initialKeys={initialKeys}
      initialCustomers={customers}
      initialContracts={contracts}
      products={products}
      initialInStockPool={inStockPool}
      initialPortalAccounts={portalAccounts}
      licenseTypeOptions={licenseTypes.filter((c) => c.isActive).map((c) => c.name)}
      canManage={canManage}
      vendorApiEnabled={vendorConfig.enabled}
      initialQuickHandoverOpen={canManage && searchParams?.quickHandover === "1"}
      initialContractId={searchParams?.contractId?.trim() || null}
      initialStatusFilter={initialStatusFilter}
      initialSearch={initialSearch}
    />
  );
}

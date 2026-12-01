import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { handoverDocumentsService } from "@/features/handover-documents/service";
import { customersService } from "@/features/customers/service";
import { contractsService } from "@/features/contracts/service";
import { licenseKeysService } from "@/features/license-keys/service";
import { AdminHandoverDocsClient } from "@/components/admin/handover-docs/admin-handover-docs-client";

interface AdminHandoverDocsPageProps {
  searchParams?: {
    docId?: string;
  };
}

export default async function AdminHandoverDocsPage({
  searchParams,
}: AdminHandoverDocsPageProps) {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const canManage =
    session.role === "super_admin" || session.role === "license_operator";
  const currentYear = new Date().getFullYear();

  const [
    initialDocs,
    customers,
    contracts,
    customerKeys,
    activeBbbgKeyIds,
    nextBbbgPreview,
    nextGxnPreview,
  ] = await Promise.all([
    handoverDocumentsService.listDocuments(),
    customersService.listCustomers(),
    contractsService.listContracts(),
    licenseKeysService.listCustomerKeys(),
    handoverDocumentsService.getKeyIdsInActiveBbbg(),
    handoverDocumentsService.getNextDocNumberPreview("handover_minute", currentYear),
    handoverDocumentsService.getNextDocNumberPreview("usage_certificate", currentYear),
  ]);

  return (
    <AdminHandoverDocsClient
      initialDocs={initialDocs}
      customers={customers}
      contracts={contracts}
      customerKeys={customerKeys}
      initialActiveBbbgKeyIds={activeBbbgKeyIds}
      nextBbbgPreview={nextBbbgPreview}
      nextGxnPreview={nextGxnPreview}
      canManage={canManage}
      initialSelectedDocId={searchParams?.docId ?? null}
    />
  );
}

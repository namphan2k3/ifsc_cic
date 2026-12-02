import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import { portalInternalKeysService } from "@/features/portal-internal-keys/service";
import { PortalInternalKeysClient } from "@/components/portal/internal-keys/portal-internal-keys-client";

export const dynamic = "force-dynamic";

export default async function PortalInternalKeysPage() {
  const state = await verifyActiveServerPortalSession();
  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }
  if (state.status === "revoked") {
    redirect("/api/portal/auth/logout?reason=locked");
  }

  const { items, quotaLimit } = await portalInternalKeysService.listInternalKeys(
    state.session.customerId,
  );

  return (
    <PortalInternalKeysClient
      customerId={state.session.customerId}
      companyName={state.session.companyName}
      initialItems={items}
      quotaLimit={quotaLimit}
    />
  );
}

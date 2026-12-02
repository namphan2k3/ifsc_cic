import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import { portalCicKeysService } from "@/features/portal-cic-keys/service";
import { PortalCicKeysClient } from "@/components/portal/cic-keys/portal-cic-keys-client";

interface PortalCicKeysPageProps {
  searchParams?: {
    unassigned?: string;
    status?: string;
    focusKey?: string;
    checkinKey?: string;
  };
}

export default async function PortalCicKeysPage({
  searchParams,
}: PortalCicKeysPageProps) {
  const state = await verifyActiveServerPortalSession();
  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }
  if (state.status === "revoked") {
    redirect("/api/portal/auth/logout?reason=locked");
  }

  const initialKeys = await portalCicKeysService.listPortalCicKeys(
    state.session.customerId,
  );

  return (
    <PortalCicKeysClient
      customerId={state.session.customerId}
      companyName={state.session.companyName}
      initialKeys={initialKeys}
      useShortPortalPaths={state.useShortPortalPaths}
      initialUnassignedOnly={searchParams?.unassigned === "1"}
      initialStatusFilter={searchParams?.status ?? "active"}
      initialFocusKeyId={searchParams?.focusKey ?? null}
      initialCheckinKeyId={searchParams?.checkinKey ?? null}
    />
  );
}

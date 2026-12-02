import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import { portalWorkspaceService } from "@/features/portal-workspace/service";
import { PortalOverviewClient } from "@/components/portal/overview/portal-overview-client";

export default async function CustomerPortalOverviewPage() {
  const state = await verifyActiveServerPortalSession();
  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }
  if (state.status === "revoked") {
    redirect("/api/portal/auth/logout?reason=locked");
  }

  const overview = await portalWorkspaceService.getPortalOverview(
    state.session.customerId,
  );

  return (
    <PortalOverviewClient
      overview={overview}
      useShortPortalPaths={state.useShortPortalPaths}
    />
  );
}

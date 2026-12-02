import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import { portalWorkspaceService } from "@/features/portal-workspace/service";
import { PortalProfileClient } from "@/components/portal/profile/portal-profile-client";

export default async function PortalProfilePage() {
  const state = await verifyActiveServerPortalSession();
  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }
  if (state.status === "revoked") {
    redirect("/api/portal/auth/logout?reason=locked");
  }

  const profileData = await portalWorkspaceService.getProfileView(
    state.session.sub,
    state.session.customerId,
  );

  return (
    <PortalProfileClient
      initialData={profileData}
      useShortPortalPaths={state.useShortPortalPaths}
    />
  );
}

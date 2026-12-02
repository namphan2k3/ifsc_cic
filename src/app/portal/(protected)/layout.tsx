import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import { PortalAppShell } from "@/components/portal/portal-app-shell";

export const dynamic = "force-dynamic";

export default async function ProtectedPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = await verifyActiveServerPortalSession();

  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }

  if (state.status === "revoked") {
    // `Phase 4 Section 7 #2`: Clear cookie via Route Handler (never `cookies().delete()` in Server Component)
    redirect("/api/portal/auth/logout?reason=locked");
  }

  return (
    <PortalAppShell
      session={state.session}
      availableCompanies={state.availableCompanies}
      useShortPortalPaths={state.useShortPortalPaths}
    >
      {children}
    </PortalAppShell>
  );
}

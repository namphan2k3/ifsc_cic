import { redirect } from "next/navigation";
import { getServerPortalSession } from "@/lib/auth/server-session";
import { PortalAppShell } from "@/components/portal/portal-app-shell";

export default function ProtectedPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = getServerPortalSession();
  if (!session) {
    redirect("/portal/login");
  }

  return <PortalAppShell session={session}>{children}</PortalAppShell>;
}

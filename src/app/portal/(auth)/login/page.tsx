import { redirect } from "next/navigation";
import { loadServerEnv } from "@/lib/env";
import { getServerPortalSession } from "@/lib/auth/server-session";
import { PortalLoginCard } from "@/components/portal/auth/portal-login-card";

export const dynamic = "force-dynamic";

export default function PortalLoginPage() {
  const session = getServerPortalSession();
  if (session) {
    redirect("/portal");
  }

  const env = loadServerEnv();
  return (
    <PortalLoginCard
      isDevMode={env.NODE_ENV !== "production" || env.ALLOW_PREVIEW_MOCK === "true"}
    />
  );
}

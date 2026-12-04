import { redirect } from "next/navigation";
import { getServerPortalSession } from "@/lib/auth/server-session";
import { PortalLoginCard } from "@/components/portal/auth/portal-login-card";

export const dynamic = "force-dynamic";

export default function PortalLoginPage() {
  const session = getServerPortalSession();
  if (session) {
    redirect("/portal");
  }

  // TODO(go-live): revert prefill to `env.NODE_ENV !== "production" || env.ALLOW_PREVIEW_MOCK === "true"`
  return <PortalLoginCard isDevMode={true} />;
}

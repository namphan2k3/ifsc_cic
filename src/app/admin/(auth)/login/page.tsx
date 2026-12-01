import { redirect } from "next/navigation";
import { loadServerEnv } from "@/lib/env";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { AdminLoginForm } from "@/components/admin/auth/admin-login-form";

export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  const session = getServerAdminSession();
  if (session) {
    redirect("/admin");
  }

  const env = loadServerEnv();
  return (
    <AdminLoginForm
      isDevMode={env.NODE_ENV !== "production" || env.ALLOW_PREVIEW_MOCK === "true"}
    />
  );
}

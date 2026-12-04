import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { AdminLoginForm } from "@/components/admin/auth/admin-login-form";

export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  const session = getServerAdminSession();
  if (session) {
    redirect("/admin");
  }

  // TODO(go-live): revert prefill to `env.NODE_ENV !== "production" || env.ALLOW_PREVIEW_MOCK === "true"`
  return <AdminLoginForm isDevMode={true} />;
}

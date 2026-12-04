import { redirect } from "next/navigation";
import { verifyActiveServerAdminSession } from "@/lib/auth/server-session";
import { AdminAppShell } from "@/components/admin/admin-app-shell";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const verified = await verifyActiveServerAdminSession();
  if (verified.status === "unauthenticated") {
    redirect("/admin/login");
  }
  if (verified.status === "revoked") {
    redirect("/api/admin/auth/logout?reason=locked");
  }

  return <AdminAppShell session={verified.session}>{children}</AdminAppShell>;
}

import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { AdminAppShell } from "@/components/admin/admin-app-shell";

export default function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  return <AdminAppShell session={session}>{children}</AdminAppShell>;
}

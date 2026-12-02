import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth/server-session";
import { supportRequestsService } from "@/features/support-requests/service";
import {
  SupportRequestStatusEnum,
  type SupportRequestStatus,
} from "@/features/support-requests/schema";
import { AdminSupportRequestsClient } from "@/components/admin/support-requests/admin-support-requests-client";

export const dynamic = "force-dynamic";

interface AdminSupportRequestsPageProps {
  searchParams?: {
    status?: string;
  };
}

export default async function AdminSupportRequestsPage({
  searchParams,
}: AdminSupportRequestsPageProps) {
  const session = getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const parsedStatus = SupportRequestStatusEnum.safeParse(searchParams?.status);
  const initialStatusFilter: SupportRequestStatus | "all" = parsedStatus.success
    ? parsedStatus.data
    : "all";

  const initialItems = await supportRequestsService.listAdminTickets(session);

  return (
    <AdminSupportRequestsClient
      initialItems={initialItems}
      initialStatusFilter={initialStatusFilter}
    />
  );
}

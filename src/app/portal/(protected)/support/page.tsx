import { redirect } from "next/navigation";
import {
  isServerOnCustomPortalHost,
  verifyActiveServerPortalSession,
} from "@/lib/auth/server-session";
import { portalHref } from "@/lib/portal-href";
import {
  SupportRequestTypeEnum,
  type SupportRequestType,
} from "@/features/support-requests/schema";
import { supportRequestsService } from "@/features/support-requests/service";
import { PortalSupportClient } from "@/components/portal/support/portal-support-client";

export const dynamic = "force-dynamic";

interface PortalSupportPageProps {
  searchParams?: {
    new?: string;
    type?: string;
    keyId?: string;
  };
}

export default async function PortalSupportPage({
  searchParams,
}: PortalSupportPageProps) {
  const state = await verifyActiveServerPortalSession();
  if (state.status === "unauthenticated") {
    redirect(portalHref("/portal/login", isServerOnCustomPortalHost()));
  }
  if (state.status === "revoked") {
    redirect("/api/portal/auth/logout?reason=locked");
  }

  const [tickets, selectableKeys] = await Promise.all([
    supportRequestsService.listPortalTickets(state.session.customerId),
    supportRequestsService.listPortalSelectableKeys(state.session.customerId),
  ]);

  const parsedType = SupportRequestTypeEnum.safeParse(searchParams?.type);
  const initialDefaultType: SupportRequestType = parsedType.success
    ? parsedType.data
    : "deactivate_transfer";

  return (
    <PortalSupportClient
      customerId={state.session.customerId}
      initialTickets={tickets}
      selectableKeys={selectableKeys}
      initialOpenNew={searchParams?.new === "1"}
      initialDefaultType={initialDefaultType}
      initialDefaultKeyId={searchParams?.keyId ?? null}
    />
  );
}

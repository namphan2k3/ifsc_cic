import { selfCheckinService } from "@/features/self-checkin/service";
import { SelfCheckinClient } from "@/components/checkin/self-checkin-client";

export const dynamic = "force-dynamic";

interface PublicCheckinPageProps {
  params: { token: string };
}

export default async function PublicSelfCheckinPage({
  params,
}: PublicCheckinPageProps) {
  const context = await selfCheckinService.getPublicContext(params.token);

  return <SelfCheckinClient token={params.token} context={context} />;
}

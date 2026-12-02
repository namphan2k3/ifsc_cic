import { NextResponse } from "next/server";
import {
  requirePortalSession,
  UnauthorizedPortalError,
} from "@/lib/auth/portal-session";
import { portalCicKeysService } from "@/features/portal-cic-keys/service";

export async function GET(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const items = await portalCicKeysService.listPortalCicKeys(session.customerId);
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách bản quyền CIC." },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PORTAL_SESSION_COOKIE,
  createPortalSessionToken,
  requirePortalSession,
  UnauthorizedPortalError,
  PortalTenantConflictError,
} from "@/lib/auth/portal-session";
import { buildCookieOptions } from "@/lib/auth/server-session";
import { customerContactsService } from "@/features/customer-contacts/service";

const PORTAL_SESSION_TTL = 60 * 60 * 24 * 7;

const SwitchCompanyBodySchema = z.object({
  customerId: z.string().uuid("Mã đơn vị chuyển đổi không hợp lệ."),
});

export async function POST(request: Request) {
  try {
    const session = await requirePortalSession(request);
    const body: unknown = await request.json();
    const parsed = SwitchCompanyBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
        { status: 400 },
      );
    }

    const email = session.email;
    if (!email) {
      return NextResponse.json(
        { error: "Phiên đăng nhập không chứa thông tin email." },
        { status: 401 },
      );
    }

    const switched = await customerContactsService.switchCompanyForEmail(
      email,
      parsed.data.customerId,
    );

    const nextToken = createPortalSessionToken(
      {
        sub: switched.contact.id,
        customerId: switched.customer.id,
        email: switched.contact.email,
        username: switched.contact.username ?? switched.contact.email,
        fullName: switched.contact.fullName,
        companyName: switched.customer.companyName,
        taxCode: switched.customer.taxCode,
      },
      PORTAL_SESSION_TTL,
    );

    const response = NextResponse.json({
      data: {
        customerId: switched.customer.id,
        companyName: switched.customer.companyName,
        taxCode: switched.customer.taxCode,
      },
    });
    response.cookies.set(
      PORTAL_SESSION_COOKIE,
      nextToken,
      buildCookieOptions(PORTAL_SESSION_TTL),
    );
    return response;
  } catch (error) {
    if (error instanceof UnauthorizedPortalError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    if (error instanceof PortalTenantConflictError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Không thể chuyển đổi đơn vị làm việc.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

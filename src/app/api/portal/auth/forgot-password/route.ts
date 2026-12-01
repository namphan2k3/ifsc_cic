import { NextResponse } from "next/server";
import { customerContactsService } from "@/features/customer-contacts/service";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const result = await customerContactsService.requestPasswordReset(body);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Yêu cầu đặt lại mật khẩu thất bại.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

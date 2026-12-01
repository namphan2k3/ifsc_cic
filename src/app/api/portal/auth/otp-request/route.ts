import { NextResponse } from "next/server";
import { customerContactsService } from "@/features/customer-contacts/service";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const result = await customerContactsService.requestLoginOtp(body);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể gửi mã OTP lúc này.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

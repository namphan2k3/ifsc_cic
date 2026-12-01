import { NextResponse } from "next/server";
import { customerContactsService } from "@/features/customer-contacts/service";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    await customerContactsService.resetPasswordWithToken(body);
    return NextResponse.json({
      ok: true,
      message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay bây giờ.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Đặt lại mật khẩu thất bại.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

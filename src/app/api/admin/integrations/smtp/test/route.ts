import { NextResponse } from "next/server";
import { z } from "zod";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { mailerService } from "@/lib/email/mailer";
import { renderCicEmailWrapper } from "@/lib/email/cic-email-wrapper";
import { emailLogsService } from "@/features/email-logs/service";
import {
  auditLogsService,
  extractRequestIp,
} from "@/features/audit-logs/service";

const TestSmtpInputSchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .email("Email nhận thư kiểm tra không hợp lệ.")
    .optional()
    .or(z.literal("")),
});

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, ["super_admin"]);
    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }

    const parsed = TestSmtpInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
        { status: 400 },
      );
    }

    const verify = await mailerService.verifyConnection();
    const recipient = parsed.data.recipientEmail?.trim() || "";

    if (!verify.ok) {
      return NextResponse.json({ data: { verify, testMail: null } });
    }

    let testMail: { ok: boolean; status: string; message: string } | null = null;
    if (recipient) {
      const subject = "[CIC] Kiểm tra kết nối máy chủ Email SMTP thành công";
      const bodyHtml = renderCicEmailWrapper(
        subject,
        `<h2 style="margin:0 0 12px;font-size:16px;color:#0f172a;">Kiểm tra kết nối máy chủ Email CIC</h2>
         <p>Đây là thư kiểm tra tự động do quản trị viên <strong>${session.fullName}</strong> kích hoạt từ trang <strong>Kết nối &amp; Tích hợp</strong>.</p>
         <p style="color:#475569;font-size:13px;">Nếu Quý anh/chị nhận được email này, máy chủ gửi thư đã sẵn sàng vận hành cho thông báo bản quyền và OTP Cổng Khách hàng.</p>`,
      );

      const outcome = await emailLogsService.sendAdHocTestEmail({
        to: recipient,
        subject,
        bodyHtml,
      });

      testMail = {
        ok: outcome.ok,
        status: outcome.status,
        message: outcome.ok
          ? outcome.redirected
            ? `Đã chuyển hướng thư kiểm tra tới ${outcome.effectiveTo} (chế độ Test Redirect).`
            : `Đã gửi thư kiểm tra tới ${outcome.effectiveTo} và ghi nhận vào Lịch sử Email.`
          : (outcome.errorMessage ?? "Gửi thư kiểm tra thất bại."),
      };
    }

    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "system_setting.test_smtp",
      entityType: "system_setting",
      entityId: "smtp_config",
      diffSummary: {
        verifyOk: verify.ok,
        simulated: verify.simulated,
        recipientEmail: recipient || null,
        testMailOk: testMail?.ok ?? null,
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({ data: { verify, testMail } });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể kiểm tra kết nối máy chủ SMTP." },
      { status: 500 },
    );
  }
}

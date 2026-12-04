import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { isCustomerIdVisibleForAdmin } from "@/lib/auth/admin-data-scope";
import { handoverDocumentsService } from "@/features/handover-documents/service";
import { buildNd30DocxBuffer } from "@/lib/nd30-docx";

export async function GET(
  request: Request,
  context: { params: { id: string } },
) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);

    const item = await handoverDocumentsService.findDocumentById(context.params.id);
    if (!item) {
      return NextResponse.json({ error: "Không tìm thấy văn bản." }, { status: 404 });
    }

    const allowed = await isCustomerIdVisibleForAdmin(session, item.doc.customerId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Bạn không có quyền tải văn bản của khách hàng ngoài phạm vi phụ trách." },
        { status: 403 },
      );
    }

    const origin = new URL(request.url).origin;
    const verifyUrl = `${origin}/verify/${encodeURIComponent(item.doc.verificationCode)}`;
    const buffer = await buildNd30DocxBuffer(item.doc, verifyUrl);

    const safeFileName = `${item.doc.docNumber.replace(/[^A-Za-z0-9_-]/g, "-")}.docx`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể kết xuất file Word (.docx)." },
      { status: 500 },
    );
  }
}

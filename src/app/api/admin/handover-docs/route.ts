import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  HandoverDocStatusEnum,
  HandoverDocTypeEnum,
  type HandoverDocStatus,
  type HandoverDocType,
} from "@/features/handover-documents/schema";
import { handoverDocumentsService } from "@/features/handover-documents/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const rawType = searchParams.get("docType") ?? "all";
    const rawStatus = searchParams.get("docStatus") ?? "all";

    const parsedType = HandoverDocTypeEnum.safeParse(rawType);
    const docType: HandoverDocType | "all" = parsedType.success ? parsedType.data : "all";
    const parsedStatus = HandoverDocStatusEnum.safeParse(rawStatus);
    const docStatus: HandoverDocStatus | "all" = parsedStatus.success
      ? parsedStatus.data
      : "all";

    const items = await handoverDocumentsService.listDocuments({
      search,
      docType,
      docStatus,
    });
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách văn bản pháp lý." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const created = await handoverDocumentsService.createDocument(
      rawBody,
      session.fullName,
    );
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể phát hành văn bản mới.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

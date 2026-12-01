import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import { ContractStatusEnum, type ContractStatus } from "@/features/contracts/schema";
import { contractsService } from "@/features/contracts/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const year = searchParams.get("year") ?? undefined;
    const rawStatus = searchParams.get("status") ?? "all";

    const parsedStatus = ContractStatusEnum.safeParse(rawStatus);
    const status: ContractStatus | "all" = parsedStatus.success
      ? parsedStatus.data
      : "all";

    const items = await contractsService.listContracts({ search, status, year });
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách hợp đồng." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin", "license_operator"]);
    const rawBody: unknown = await request.json();
    const created = await contractsService.createContract(rawBody);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể tạo hợp đồng mới.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

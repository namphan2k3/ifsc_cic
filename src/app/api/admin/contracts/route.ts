import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  filterByCustomerScope,
  resolveAdminVisibleCustomerIds,
} from "@/lib/auth/admin-data-scope";
import { ContractStatusEnum, type ContractStatus } from "@/features/contracts/schema";
import { contractsService } from "@/features/contracts/service";
import { auditLogsService, extractRequestIp } from "@/features/audit-logs/service";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession(request, [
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

    const [items, visibleIds] = await Promise.all([
      contractsService.listContracts({ search, status, year }),
      resolveAdminVisibleCustomerIds(session),
    ]);
    return NextResponse.json({
      data: filterByCustomerScope(items, visibleIds, (row) => row.contract.customerId),
    });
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
    const session = await requireAdminSession(request, [
      "super_admin",
      "license_operator",
    ]);
    const rawBody: unknown = await request.json();
    const created = await contractsService.createContract(rawBody);
    await auditLogsService.recordAuditSafe({
      actorType: "admin",
      actorId: session.sub,
      actorName: session.fullName,
      action: "contract.create",
      entityType: "contract",
      entityId: created.contract.id,
      diffSummary: {
        contractCode: created.contract.contractCode,
        customerId: created.contract.customerId,
        contractStatus: created.contract.contractStatus,
      },
      ipAddress: extractRequestIp(request),
    });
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

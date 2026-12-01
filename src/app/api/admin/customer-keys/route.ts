import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
} from "@/lib/auth/admin-session";
import {
  LicenseVendorStatusEnum,
  type LicenseVendorStatus,
} from "@/features/license-keys/schema";
import { licenseKeysService } from "@/features/license-keys/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, [
      "super_admin",
      "license_operator",
      "sales_viewer",
    ]);

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const customerId = searchParams.get("customerId") ?? undefined;
    const contractId = searchParams.get("contractId") ?? undefined;
    const productId = searchParams.get("productId") ?? undefined;
    const rawStatus = searchParams.get("vendorStatus") ?? "all";

    const parsedStatus = LicenseVendorStatusEnum.safeParse(rawStatus);
    const vendorStatus: LicenseVendorStatus | "all" = parsedStatus.success
      ? parsedStatus.data
      : "all";

    const items = await licenseKeysService.listCustomerKeys({
      search,
      customerId,
      contractId,
      productId,
      vendorStatus,
    });
    return NextResponse.json({ data: items });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách Key Khách hàng." },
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
    const created = await licenseKeysService.issueCustomerKeys(
      rawBody,
      session.fullName,
    );
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message =
      error instanceof Error ? error.message : "Không thể cấp Key cho khách hàng.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

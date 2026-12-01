import { NextResponse } from "next/server";
import {
  requireAdminSession,
  UnauthorizedAdminError,
  type AdminRole,
} from "@/lib/auth/admin-session";
import { adminUsersService } from "@/features/admin-users/service";

export async function GET(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const rawRole = searchParams.get("role") ?? "all";
    const rawStatus = searchParams.get("status") ?? "all";

    const role =
      rawRole === "super_admin" ||
      rawRole === "license_operator" ||
      rawRole === "sales_viewer"
        ? (rawRole as AdminRole)
        : "all";
    const status =
      rawStatus === "active" || rawStatus === "inactive" ? rawStatus : "all";

    const users = await adminUsersService.listUsers({ search, role, status });
    return NextResponse.json({ data: users });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Không thể tải danh sách nhân sự." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession(request, ["super_admin"]);
    const body: unknown = await request.json();
    const created = await adminUsersService.createUser(body);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Không thể tạo tài khoản nhân sự.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

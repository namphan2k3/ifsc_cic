import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { adminUsersService } from "@/features/admin-users/service";

describe("Admin Users & RBAC Service (T1.3)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("authenticates seeded CIC admin via scrypt and strips passwordHash from returned entity", async () => {
    const user = await adminUsersService.authenticateAdmin({
      identifier: "admin",
      password: "CicAdmin@2026",
    });

    expect(user.username).toBe("admin");
    expect(user.role).toBe("super_admin");
    expect("passwordHash" in user).toBe(false);

    await expect(
      adminUsersService.authenticateAdmin({
        identifier: "admin",
        password: "WrongPassword123",
      }),
    ).rejects.toThrow(/không chính xác/);
  });

  it("creates new staff with one-way scrypt hash and enforces self-lockout protection", async () => {
    const created = await adminUsersService.createUser({
      username: "ha.tt",
      email: "ha.tt@cic.com.vn",
      fullName: "Trần Thu Hà",
      password: "NewStaffPassword@2026",
      role: "license_operator",
      unitCode: "Trung tâm DCS",
      isActive: true,
    });

    expect(created.username).toBe("ha.tt");

    const loggedIn = await adminUsersService.authenticateAdmin({
      identifier: "ha.tt@cic.com.vn",
      password: "NewStaffPassword@2026",
    });
    expect(loggedIn.id).toBe(created.id);

    // Self-lockout & self-demotion guard on super_admin
    const admin = await adminUsersService.authenticateAdmin({
      identifier: "admin",
      password: "CicAdmin@2026",
    });

    await expect(
      adminUsersService.updateUser(admin.id, { isActive: false }, admin.id),
    ).rejects.toThrow(/tự khóa/);

    await expect(
      adminUsersService.updateUser(admin.id, { role: "sales_viewer" }, admin.id),
    ).rejects.toThrow(/tự hạ quyền/);
  });
});

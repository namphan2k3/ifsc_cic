import { describe, it, expect, beforeEach } from "vitest";
import { resetRepositoriesForTest } from "@/lib/repo-factory";
import { customerContactsService } from "@/features/customer-contacts/service";
import { emailLogsService } from "@/features/email-logs/service";

describe("Customer Portal Dual Auth: 6-Digit Email OTP & Password Reset (T1.4)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetRepositoriesForTest();
  });

  it("returns anti-enumeration message for unknown emails without leaking account existence", async () => {
    const unknownRes = await customerContactsService.requestLoginOtp({
      email: "unknown.person@nowhere.vn",
    });
    const knownRes = await customerContactsService.requestLoginOtp({
      email: "it.admin@pctiengiang.vn",
    });

    expect(unknownRes.message).toBe(knownRes.message);
    expect(unknownRes.devOtpPreview).toBeUndefined();
    expect(knownRes.devOtpPreview).toMatch(/^\d{6}$/);
  });

  it("enforces 60s cooldown, verifies valid 6-digit OTP, and burns OTP after 1-time use", async () => {
    const reqRes = await customerContactsService.requestLoginOtp({
      email: "it.admin@pctiengiang.vn",
    });
    const otpCode = reqRes.devOtpPreview!;

    // Immediate re-request within 60s cooldown is blocked
    await expect(
      customerContactsService.requestLoginOtp({ email: "it.admin@pctiengiang.vn" }),
    ).rejects.toThrow(/60 giây/);

    const loginRes = await customerContactsService.verifyLoginOtp({
      email: "it.admin@pctiengiang.vn",
      otpCode,
    });

    expect(loginRes.status).toBe("authenticated");
    if (loginRes.status === "authenticated") {
      expect(loginRes.customer.taxCode).toBe("0300942001-020");
      expect("otpCodeHash" in loginRes.contact).toBe(false);
    }

    // Reusing the burned OTP must fail immediately
    await expect(
      customerContactsService.verifyLoginOtp({
        email: "it.admin@pctiengiang.vn",
        otpCode,
      }),
    ).rejects.toThrow(/hết hạn hoặc bị hủy/);
  });

  it("destroys OTP automatically after 5 consecutive wrong attempts (anti-brute-force)", async () => {
    const reqRes = await customerContactsService.requestLoginOtp({
      email: "vanthu@banqlda2.gov.vn",
    });
    const realOtp = reqRes.devOtpPreview!;
    const wrongOtp = realOtp === "000000" ? "111111" : "000000";

    for (let i = 1; i <= 4; i++) {
      await expect(
        customerContactsService.verifyLoginOtp({
          email: "vanthu@banqlda2.gov.vn",
          otpCode: wrongOtp,
        }),
      ).rejects.toThrow(/không chính xác/);
    }

    // 5th wrong attempt burns the OTP
    await expect(
      customerContactsService.verifyLoginOtp({
        email: "vanthu@banqlda2.gov.vn",
        otpCode: wrongOtp,
      }),
    ).rejects.toThrow(/quá 5 lần/);

    // Even the real OTP is now rejected because the challenge was burned
    await expect(
      customerContactsService.verifyLoginOtp({
        email: "vanthu@banqlda2.gov.vn",
        otpCode: realOtp,
      }),
    ).rejects.toThrow(/hết hạn hoặc bị hủy/);
  });

  it("supports multi-company tenant selection when 1 IT email manages multiple organizations", async () => {
    const reqRes = await customerContactsService.requestLoginOtp({
      email: "it.group@evnspc.vn",
    });

    const step1 = await customerContactsService.verifyLoginOtp({
      email: "it.group@evnspc.vn",
      otpCode: reqRes.devOtpPreview!,
    });

    expect(step1.status).toBe("select_company");
    if (step1.status === "select_company") {
      expect(step1.companies).toHaveLength(2);
      const binhThuan = step1.companies.find((c) => c.taxCode === "0300942001-016")!;

      const step2 = await customerContactsService.verifyLoginOtp({
        email: "it.group@evnspc.vn",
        otpCode: reqRes.devOtpPreview!,
        customerId: binhThuan.customerId,
      });

      expect(step2.status).toBe("authenticated");
      if (step2.status === "authenticated") {
        expect(step2.customer.companyName).toBe("CÔNG TY ĐIỆN LỰC BÌNH THUẬN");
      }
    }
  });

  it("completes 1-time password reset token flow and rejects token reuse", async () => {
    const resetReq = await customerContactsService.requestPasswordReset({
      email: "it.admin@pctiengiang.vn",
    });
    const token = resetReq.devResetToken!;

    await customerContactsService.resetPasswordWithToken({
      token,
      newPassword: "UpdatedSecurePwd@2026",
    });

    const authRes = await customerContactsService.authenticateByPassword({
      identifier: "it.admin@pctiengiang.vn",
      password: "UpdatedSecurePwd@2026",
    });
    expect(authRes.status).toBe("authenticated");

    // Reusing reset token must fail
    await expect(
      customerContactsService.resetPasswordWithToken({
        token,
        newPassword: "AnotherPassword@2026",
      }),
    ).rejects.toThrow(/không hợp lệ hoặc đã hết hạn/);
  });

  it("dispatches real email_logs entries (triggerType=portal_auth, resend locked) for OTP, reset & activation", async () => {
    const otpReq = await customerContactsService.requestLoginOtp({
      email: "it.admin@pctiengiang.vn",
    });
    expect(otpReq.devOtpPreview).toMatch(/^\d{6}$/);

    const resetReq = await customerContactsService.requestPasswordReset(
      { email: "it.admin@pctiengiang.vn" },
      "https://qlkh.cic.com.vn",
    );
    expect(resetReq.devResetToken).toBeTruthy();

    const actReq = await customerContactsService.sendActivationLink(
      "44444444-4444-4444-8444-444444444401",
      "https://qlkh.cic.com.vn",
    );
    expect(actReq.devResetToken).toBeTruthy();

    const logs = await emailLogsService.listLogs({ triggerType: "portal_auth" });
    const recentTo = logs.filter((l) => l.log.recipientTo === "it.admin@pctiengiang.vn");
    expect(recentTo.length).toBeGreaterThanOrEqual(3);
    expect(recentTo.every((l) => l.log.status === "sent" && l.canResend === false)).toBe(true);
  });
});

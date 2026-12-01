import "server-only";
import { loadServerEnv } from "@/lib/env";
import {
  getCustomerContactRepository,
  getCustomerRepository,
} from "@/lib/repo-factory";
import {
  generateOpaqueToken,
  generateSixDigitOtp,
  hashPassword,
  sha256Hex,
  timingSafeMatchHex,
  verifyPassword,
} from "@/lib/auth/password";
import type { Customer } from "@/features/customers/schema";
import {
  PortalForgotPasswordSchema,
  PortalOtpRequestSchema,
  PortalOtpVerifySchema,
  PortalPasswordLoginSchema,
  PortalResetPasswordSchema,
  type CustomerContact,
} from "./schema";

export interface PortalCompanyOption {
  customerId: string;
  companyName: string;
  taxCode: string;
}

export type PortalLoginResult =
  | {
      status: "authenticated";
      contact: CustomerContact;
      customer: Customer;
    }
  | {
      status: "select_company";
      companies: PortalCompanyOption[];
    };

const GENERIC_OTP_SENT_MESSAGE =
  "Nếu địa chỉ email đã được cấp quyền trên hệ thống, mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 5 phút).";

const GENERIC_RESET_SENT_MESSAGE =
  "Nếu địa chỉ email hợp lệ, liên kết đặt lại mật khẩu (hiệu lực 24 giờ) đã được gửi tới hộp thư của bạn.";

function buildOtpSaltedHash(email: string, otpCode: string): string {
  return sha256Hex(`${email.trim().toLowerCase()}:${otpCode.trim()}`);
}

export const customerContactsService = {
  async listContactsByCustomerId(customerId: string): Promise<CustomerContact[]> {
    return getCustomerContactRepository().findByCustomerId(customerId);
  },

  async authenticateByPassword(rawInput: unknown): Promise<PortalLoginResult> {
    const parsed = PortalPasswordLoginSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Thông tin đăng nhập không hợp lệ.");
    }

    const contactRepo = getCustomerContactRepository();
    const customerRepo = getCustomerRepository();
    const candidates = await contactRepo.findLoginCandidatesByIdentifier(
      parsed.data.identifier,
    );

    if (candidates.length === 0) {
      throw new Error("Thông tin đăng nhập không chính xác.");
    }

    const verifiedRecords = [];
    for (const candidate of candidates) {
      if (await verifyPassword(parsed.data.password, candidate.passwordHash)) {
        verifiedRecords.push(candidate);
      }
    }

    if (verifiedRecords.length === 0) {
      throw new Error("Thông tin đăng nhập không chính xác.");
    }

    if (verifiedRecords.length > 1 && !parsed.data.customerId) {
      const companies: PortalCompanyOption[] = [];
      for (const rec of verifiedRecords) {
        const cust = await customerRepo.findById(rec.contact.customerId);
        if (cust) {
          companies.push({
            customerId: cust.id,
            companyName: cust.companyName,
            taxCode: cust.taxCode,
          });
        }
      }
      return { status: "select_company", companies };
    }

    const chosen = parsed.data.customerId
      ? verifiedRecords.find((r) => r.contact.customerId === parsed.data.customerId)
      : verifiedRecords[0];

    if (!chosen) {
      throw new Error("Đơn vị lựa chọn không hợp lệ cho tài khoản này.");
    }

    const customer = await customerRepo.findById(chosen.contact.customerId);
    if (!customer) {
      throw new Error("Không tìm thấy hồ sơ pháp nhân của tài khoản này.");
    }

    await contactRepo.touchLastLogin(chosen.contact.id);
    return { status: "authenticated", contact: chosen.contact, customer };
  },

  async requestLoginOtp(rawInput: unknown): Promise<{
    message: string;
    devOtpPreview?: string;
  }> {
    const parsed = PortalOtpRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Địa chỉ email không hợp lệ.");
    }

    const email = parsed.data.email;
    const contactRepo = getCustomerContactRepository();
    const candidates = await contactRepo.findLoginCandidatesByEmail(email);

    if (candidates.length === 0) {
      return { message: GENERIC_OTP_SENT_MESSAGE };
    }

    const nowMs = Date.now();
    const first = candidates[0]!;
    if (first.otpCooldownUntil && new Date(first.otpCooldownUntil).getTime() > nowMs) {
      throw new Error("Vui lòng đợi ít nhất 60 giây trước khi yêu cầu gửi lại mã mới.");
    }

    const otpCode = generateSixDigitOtp();
    const otpHash = buildOtpSaltedHash(email, otpCode);
    const expiresAtIso = new Date(nowMs + 5 * 60 * 1000).toISOString();
    const cooldownUntilIso = new Date(nowMs + 60 * 1000).toISOString();

    await contactRepo.saveOtpChallengeByEmail(
      email,
      otpHash,
      expiresAtIso,
      cooldownUntilIso,
    );

    const env = loadServerEnv();
    if (env.NODE_ENV !== "production") {
      return { message: GENERIC_OTP_SENT_MESSAGE, devOtpPreview: otpCode };
    }
    return { message: GENERIC_OTP_SENT_MESSAGE };
  },

  async verifyLoginOtp(rawInput: unknown): Promise<PortalLoginResult> {
    const parsed = PortalOtpVerifySchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Mã OTP không hợp lệ.");
    }

    const { email, otpCode, customerId } = parsed.data;
    const contactRepo = getCustomerContactRepository();
    const customerRepo = getCustomerRepository();
    const candidates = await contactRepo.findLoginCandidatesByEmail(email);

    if (candidates.length === 0) {
      throw new Error("Mã xác thực không đúng hoặc đã hết hiệu lực.");
    }

    const primary = candidates[0]!;
    if (
      !primary.otpCodeHash ||
      !primary.otpExpiresAt ||
      new Date(primary.otpExpiresAt).getTime() < Date.now() ||
      primary.otpAttempts >= 5
    ) {
      throw new Error("Mã xác thực đã hết hạn hoặc bị hủy. Vui lòng nhận mã mới.");
    }

    const providedHash = buildOtpSaltedHash(email, otpCode);
    if (!timingSafeMatchHex(providedHash, primary.otpCodeHash)) {
      const attempts = await contactRepo.incrementOtpAttemptsByEmail(email);
      if (attempts >= 5) {
        throw new Error("Bạn đã nhập sai quá 5 lần. Mã OTP đã bị hủy, vui lòng xin mã mới.");
      }
      throw new Error(`Mã xác thực không chính xác (còn ${5 - attempts} lần thử).`);
    }

    if (candidates.length > 1 && !customerId) {
      const companies: PortalCompanyOption[] = [];
      for (const rec of candidates) {
        const cust = await customerRepo.findById(rec.contact.customerId);
        if (cust) {
          companies.push({
            customerId: cust.id,
            companyName: cust.companyName,
            taxCode: cust.taxCode,
          });
        }
      }
      return { status: "select_company", companies };
    }

    const chosen = customerId
      ? candidates.find((c) => c.contact.customerId === customerId)
      : candidates[0];

    if (!chosen) {
      throw new Error("Đơn vị lựa chọn không hợp lệ cho tài khoản này.");
    }

    const customer = await customerRepo.findById(chosen.contact.customerId);
    if (!customer) {
      throw new Error("Không tìm thấy hồ sơ pháp nhân của tài khoản này.");
    }

    await contactRepo.clearOtpByEmail(email);
    await contactRepo.touchLastLogin(chosen.contact.id);

    return { status: "authenticated", contact: chosen.contact, customer };
  },

  async requestPasswordReset(rawInput: unknown): Promise<{
    message: string;
    devResetToken?: string;
  }> {
    const parsed = PortalForgotPasswordSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Địa chỉ email không hợp lệ.");
    }

    const contactRepo = getCustomerContactRepository();
    const candidates = await contactRepo.findLoginCandidatesByEmail(parsed.data.email);
    if (candidates.length === 0) {
      return { message: GENERIC_RESET_SENT_MESSAGE };
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await contactRepo.saveResetToken(candidates[0]!.contact.id, tokenHash, expiresAtIso);

    const env = loadServerEnv();
    if (env.NODE_ENV !== "production") {
      return { message: GENERIC_RESET_SENT_MESSAGE, devResetToken: rawToken };
    }
    return { message: GENERIC_RESET_SENT_MESSAGE };
  },

  async resetPasswordWithToken(rawInput: unknown): Promise<void> {
    const parsed = PortalResetPasswordSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Dữ liệu đặt lại mật khẩu không hợp lệ.");
    }

    const contactRepo = getCustomerContactRepository();
    const tokenHash = sha256Hex(parsed.data.token);
    const record = await contactRepo.findByResetTokenHash(tokenHash);

    if (
      !record ||
      !record.resetTokenExpiresAt ||
      new Date(record.resetTokenExpiresAt).getTime() < Date.now()
    ) {
      throw new Error("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn 24 giờ.");
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await contactRepo.consumeResetTokenAndSetPassword(record.contact.id, newHash);
  },
};

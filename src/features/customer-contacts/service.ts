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
  dispatchPortalOtpEmail,
  dispatchPortalResetOrActivationEmail,
} from "./portal-auth-mailer";
import {
  CreatePortalAccountInputSchema,
  PortalForgotPasswordSchema,
  PortalOtpRequestSchema,
  PortalOtpVerifySchema,
  PortalPasswordLoginSchema,
  PortalResetPasswordSchema,
  UpdatePortalAccountInputSchema,
  type CustomerContact,
  type PortalAccountListItem,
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

  async listPortalAccounts(): Promise<PortalAccountListItem[]> {
    const [contacts, customers] = await Promise.all([
      getCustomerContactRepository().findAll(),
      getCustomerRepository().findAll(),
    ]);

    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const emailCounts = new Map<string, number>();
    for (const c of contacts) {
      const key = c.email.toLowerCase();
      emailCounts.set(key, (emailCounts.get(key) ?? 0) + 1);
    }

    return contacts.map((contact) => {
      const cust = customerMap.get(contact.customerId);
      return {
        contact,
        companyName: cust?.companyName ?? "Đơn vị không xác định",
        taxCode: cust?.taxCode ?? "—",
        linkedCompanyCount: emailCounts.get(contact.email.toLowerCase()) ?? 1,
      };
    });
  },

  async createPortalAccount(rawInput: unknown): Promise<PortalAccountListItem> {
    const parsed = CreatePortalAccountInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Thông tin tài khoản Portal không hợp lệ.",
      );
    }

    const customer = await getCustomerRepository().findById(parsed.data.customerId);
    if (!customer) {
      throw new Error("Không tìm thấy đơn vị khách hàng được chọn.");
    }

    const contactRepo = getCustomerContactRepository();
    const duplicate = await contactRepo.findByCustomerAndEmail(
      parsed.data.customerId,
      parsed.data.email,
    );
    if (duplicate) {
      throw new Error(
        `Email "${parsed.data.email}" đã tồn tại trên đơn vị "${customer.companyName}".`,
      );
    }

    const passwordHash = parsed.data.initialPassword
      ? await hashPassword(parsed.data.initialPassword)
      : null;

    const created = await contactRepo.create(parsed.data, passwordHash);
    if (passwordHash) {
      await contactRepo.syncPasswordHashByEmail(created.email, passwordHash);
    }

    const allContacts = await contactRepo.findAll();
    const linkedCompanyCount = allContacts.filter(
      (c) => c.email.toLowerCase() === created.email.toLowerCase(),
    ).length;

    return {
      contact: created,
      companyName: customer.companyName,
      taxCode: customer.taxCode,
      linkedCompanyCount,
    };
  },

  async updatePortalAccount(
    id: string,
    rawInput: unknown,
  ): Promise<PortalAccountListItem> {
    const parsed = UpdatePortalAccountInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật tài khoản Portal không hợp lệ.",
      );
    }

    const contactRepo = getCustomerContactRepository();
    const current = await contactRepo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy tài khoản Cổng Khách hàng cần cập nhật.");
    }

    if (parsed.data.email && parsed.data.email !== current.email.toLowerCase()) {
      const duplicate = await contactRepo.findByCustomerAndEmail(
        current.customerId,
        parsed.data.email,
      );
      if (duplicate && duplicate.id !== id) {
        throw new Error(`Email "${parsed.data.email}" đã tồn tại trên đơn vị này.`);
      }
    }

    const newHash = parsed.data.newPassword
      ? await hashPassword(parsed.data.newPassword)
      : undefined;

    const updated = await contactRepo.update(id, parsed.data, newHash);
    if (newHash) {
      await contactRepo.syncPasswordHashByEmail(updated.email, newHash);
    }

    const [customer, allContacts] = await Promise.all([
      getCustomerRepository().findById(updated.customerId),
      contactRepo.findAll(),
    ]);
    const linkedCompanyCount = allContacts.filter(
      (c) => c.email.toLowerCase() === updated.email.toLowerCase(),
    ).length;

    return {
      contact: updated,
      companyName: customer?.companyName ?? "Đơn vị không xác định",
      taxCode: customer?.taxCode ?? "—",
      linkedCompanyCount,
    };
  },

  async sendActivationLink(
    id: string,
    baseUrl?: string,
  ): Promise<{ message: string; devResetToken?: string }> {
    const contactRepo = getCustomerContactRepository();
    const current = await contactRepo.findById(id);
    if (!current) {
      throw new Error("Không tìm thấy tài khoản Cổng Khách hàng.");
    }
    if (!current.isActive || !current.canLogin) {
      throw new Error("Tài khoản đang bị khóa hoặc chưa bật quyền đăng nhập Portal.");
    }

    const rawToken = generateOpaqueToken(24);
    const tokenHash = sha256Hex(rawToken);
    const expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await contactRepo.saveResetToken(current.id, tokenHash, expiresAtIso);

    const customer = await getCustomerRepository().findById(current.customerId);
    await dispatchPortalResetOrActivationEmail({
      customerId: current.customerId,
      email: current.email,
      recipientName: current.fullName,
      companyName: customer?.companyName ?? "Quý đơn vị",
      taxCode: customer?.taxCode ?? "—",
      rawToken,
      baseUrl,
      mode: "activation",
    });

    const env = loadServerEnv();
    const message = `Đã gửi liên kết kích hoạt & đặt mật khẩu (hiệu lực 24 giờ) tới ${current.email}.`;
    if (env.NODE_ENV !== "production") {
      return { message, devResetToken: rawToken };
    }
    return { message };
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

    const customer = await getCustomerRepository().findById(first.contact.customerId);
    await dispatchPortalOtpEmail({
      customerId: first.contact.customerId,
      email,
      recipientName: first.contact.fullName,
      companyName: customer?.companyName ?? "Quý đơn vị",
      taxCode: customer?.taxCode ?? "—",
      otpCode,
    });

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

  async requestPasswordReset(
    rawInput: unknown,
    baseUrl?: string,
  ): Promise<{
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

    const primaryContact = candidates[0]!.contact;
    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await contactRepo.saveResetToken(primaryContact.id, tokenHash, expiresAtIso);

    const customer = await getCustomerRepository().findById(primaryContact.customerId);
    await dispatchPortalResetOrActivationEmail({
      customerId: primaryContact.customerId,
      email: primaryContact.email,
      recipientName: primaryContact.fullName,
      companyName: customer?.companyName ?? "Quý đơn vị",
      taxCode: customer?.taxCode ?? "—",
      rawToken,
      baseUrl,
      mode: "reset",
    });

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

  async switchCompanyForEmail(
    email: string,
    targetCustomerId: string,
  ): Promise<{ contact: CustomerContact; customer: Customer }> {
    const contactRepo = getCustomerContactRepository();
    const candidates = await contactRepo.findLoginCandidatesByEmail(email);
    const target = candidates.find(
      (c) => c.contact.customerId === targetCustomerId,
    );
    if (!target) {
      throw new Error(
        "Bạn không có quyền truy cập hoặc tài khoản tại đơn vị này đã bị khóa.",
      );
    }
    const customer = await getCustomerRepository().findById(targetCustomerId);
    if (!customer) {
      throw new Error("Không tìm thấy hồ sơ pháp nhân của đơn vị đã chọn.");
    }
    await contactRepo.touchLastLogin(target.contact.id);
    return { contact: target.contact, customer };
  },
};

import "server-only";
import path from "node:path";
import fs from "node:fs";
import nodemailer from "nodemailer";
import { systemSettingsService } from "@/features/system-settings/service";
import type { SmtpRuntimeConfig } from "@/features/system-settings/schema";
import {
  CIC_EMAIL_HEADER_CID,
  CIC_EMAIL_HEADER_DATA_URI,
} from "./cic-email-header-data-uri";

export interface SendMailInput {
  to: string;
  cc?: string | null;
  subject: string;
  bodyHtml: string;
}

export interface SendMailOutcome {
  ok: boolean;
  simulated: boolean;
  effectiveTo: string;
  effectiveCc: string | null;
  effectiveSubject: string;
  redirected: boolean;
  messageId: string | null;
  errorMessage: string | null;
}

function applyTestRedirect(
  input: SendMailInput,
  config: SmtpRuntimeConfig,
): {
  effectiveTo: string;
  effectiveCc: string | null;
  effectiveSubject: string;
  redirected: boolean;
} {
  const redirect = config.testRedirectEmail.trim();
  if (!redirect) {
    return {
      effectiveTo: input.to.trim(),
      effectiveCc: input.cc?.trim() || null,
      effectiveSubject: input.subject,
      redirected: false,
    };
  }

  return {
    effectiveTo: redirect,
    effectiveCc: null,
    effectiveSubject: `[TEST → ${input.to.trim()}] ${input.subject}`,
    redirected: true,
  };
}

/**
 * Unified Mailer Service (`BR-5.3.5` & `BR-5.3.6`), modeled after CIC's official
 * `cic-web` Nodemailer transporter (`smtp.gmail.com:465` / `SMTP_SECURE=true`) with:
 * - Safe `SimulatedMailerAdapter` fallback in Mock/Demo mode or when SMTP credentials are absent.
 * - Mandatory `testRedirectEmail` interception for zero accidental customer emails during UAT.
 */
export const mailerService = {
  async sendEmail(input: SendMailInput): Promise<SendMailOutcome> {
    const config = await systemSettingsService.getRuntimeSmtpConfig();
    const { effectiveTo, effectiveCc, effectiveSubject, redirected } =
      applyTestRedirect(input, config);

    const hasRealSmtp =
      config.mode === "smtp" &&
      Boolean(config.host && config.user && config.pass);

    if (!hasRealSmtp) {
      // Deterministic failure simulation for UAT Resend verification (`fail@` / `bounce@`)
      if (
        !redirected &&
        /(?:^|[,\s])(fail|bounce)@/i.test(effectiveTo)
      ) {
        return {
          ok: false,
          simulated: true,
          effectiveTo,
          effectiveCc,
          effectiveSubject,
          redirected,
          messageId: null,
          errorMessage:
            "SMTP 550 Mailbox unavailable (Mô phỏng lỗi gửi thư để kiểm thử tính năng Resend).",
        };
      }

      return {
        ok: true,
        simulated: true,
        effectiveTo,
        effectiveCc,
        effectiveSubject,
        redirected,
        messageId: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        errorMessage: null,
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure || config.port === 465,
        auth: {
          user: config.user,
          pass: config.pass,
        },
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 12_000,
      });

      const headerImgPath = path.join(
        process.cwd(),
        "public",
        "images",
        "cic-email-header.png",
      );
      const usesHeaderBanner =
        input.bodyHtml.includes(CIC_EMAIL_HEADER_DATA_URI) &&
        fs.existsSync(headerImgPath);
      const smtpHtml = usesHeaderBanner
        ? input.bodyHtml.replaceAll(
            CIC_EMAIL_HEADER_DATA_URI,
            `cid:${CIC_EMAIL_HEADER_CID}`,
          )
        : input.bodyHtml;

      const info = await transporter.sendMail({
        from: `"${config.fromName}" <${config.fromAddress}>`,
        to: effectiveTo,
        cc: effectiveCc ?? undefined,
        subject: effectiveSubject,
        html: smtpHtml,
        text: input.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        replyTo: config.adminNotificationEmail || config.fromAddress,
        attachments: usesHeaderBanner
          ? [
              {
                filename: "cic-email-header.png",
                path: headerImgPath,
                cid: CIC_EMAIL_HEADER_CID,
                contentDisposition: "inline",
              },
            ]
          : undefined,
      });

      return {
        ok: true,
        simulated: false,
        effectiveTo,
        effectiveCc,
        effectiveSubject,
        redirected,
        messageId: info.messageId ?? null,
        errorMessage: null,
      };
    } catch (err) {
      return {
        ok: false,
        simulated: false,
        effectiveTo,
        effectiveCc,
        effectiveSubject,
        redirected,
        messageId: null,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Không thể gửi email qua máy chủ SMTP.",
      };
    }
  },

  async verifyConnection(): Promise<{
    ok: boolean;
    simulated: boolean;
    message: string;
  }> {
    const config = await systemSettingsService.getRuntimeSmtpConfig();
    if (config.mode !== "smtp" || !config.host || !config.user || !config.pass) {
      return {
        ok: true,
        simulated: true,
        message:
          "Đang chạy chế độ SimulatedMailer (mô phỏng gửi thư & lưu đầy đủ Email Logs). Điền đủ SMTP Host/User/Pass và chọn chế độ SMTP thật để kết nối máy chủ thư.",
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure || config.port === 465,
        auth: { user: config.user, pass: config.pass },
        connectionTimeout: 8_000,
      });
      await transporter.verify();
      return {
        ok: true,
        simulated: false,
        message: `Kết nối thành công tới máy chủ SMTP ${config.host}:${config.port}.`,
      };
    } catch (err) {
      return {
        ok: false,
        simulated: false,
        message:
          err instanceof Error
            ? err.message
            : "Xác thực kết nối SMTP thất bại.",
      };
    }
  },
};

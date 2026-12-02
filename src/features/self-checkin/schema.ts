import { z } from "zod";

const OptionalTrimmed = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const BatchCheckinLinkInputSchema = z.object({
  keyIds: z
    .array(z.string().uuid("Mã bản quyền không hợp lệ."))
    .min(1, "Vui lòng chọn tối thiểu 01 bản quyền để tạo liên kết.")
    .max(200, "Mỗi lần tạo hàng loạt tối đa 200 liên kết."),
});
export type BatchCheckinLinkInput = z.infer<typeof BatchCheckinLinkInputSchema>;

/**
 * Public engineer declaration form schema (`BR-4.3.3`):
 * Minimum mandatory fields: `endUserName` (>= 2 chars) + `pcName` (>= 2 chars).
 * Optional fields default strictly to `null` (NO COALESCE keeping old employee data!).
 */
export const SelfCheckinSubmitInputSchema = z.object({
  endUserName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập họ và tên người sử dụng (tối thiểu 2 ký tự).")
    .max(150, "Họ và tên tối đa 150 ký tự."),
  pcName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập Tên máy tính / PC Name (tối thiểu 2 ký tự).")
    .max(150, "Tên máy tính tối đa 150 ký tự."),
  macAddress: OptionalTrimmed(100),
  department: OptionalTrimmed(150),
  endUserEmail: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine(
      (v) => v === null || z.string().email().safeParse(v).success,
      "Email công việc không đúng định dạng.",
    ),
  endUserPhone: OptionalTrimmed(50),
});
export type SelfCheckinSubmitInput = z.infer<typeof SelfCheckinSubmitInputSchema>;

export interface GeneratedCheckinLinkItem {
  keyId: string;
  keyCode: string;
  productName: string;
  expiredAt: string | null;
  checkinUrl: string;
  checkinExpiresAt: string;
  replacedExistingLink: boolean;
}

/**
 * STRICT PUBLIC WHITELIST for `/checkin/[token]` (`BR-4.3.2` — ZERO LEAK):
 * NEVER exposes previous employee's `pcName`, `macAddress`, `endUserName`,
 * `endUserEmail`, `endUserPhone`, `department`, `customerNote`, or `adminNote`.
 */
export interface PublicCheckinContext {
  companyName: string;
  productName: string;
  version: string | null;
  keyCode: string;
  expiredAt: string | null;
  installerUrl: string | null;
  guideUrl: string | null;
  deactivationNote: string | null;
  checkinExpiresAt: string;
}

export class CheckinTokenGoneError extends Error {
  public readonly statusCode = 410;

  constructor(
    message = "Liên kết giao bản quyền này đã hoàn tất khai báo hoặc hết thời hạn hiệu lực. Vui lòng liên hệ bộ phận CNTT của đơn vị.",
  ) {
    super(message);
    this.name = "CheckinTokenGoneError";
  }
}

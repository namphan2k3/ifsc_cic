import { z } from "zod";
import { LicenseVendorStatusEnum } from "@/features/license-keys/schema";

export const KeyCheckLogSchema = z.object({
  id: z.string().uuid(),
  licenseKeyId: z.string().uuid(),
  vendorStatus: z.union([LicenseVendorStatusEnum, z.literal("error")]),
  rawPayload: z.record(z.unknown()),
  checkedBy: z.string().nullable(),
  checkedAt: z.string(),
});

export type KeyCheckLog = z.infer<typeof KeyCheckLogSchema>;

export interface CreateKeyCheckLogInput {
  licenseKeyId: string;
  vendorStatus: KeyCheckLog["vendorStatus"];
  rawPayload: Record<string, unknown>;
  checkedBy: string | null;
  checkedAt?: string;
}

export class VendorCheckBadRequestError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "VendorCheckBadRequestError";
  }
}

export class VendorCheckNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = "VendorCheckNotFoundError";
  }
}

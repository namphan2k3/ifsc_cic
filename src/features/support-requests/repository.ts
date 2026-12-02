import type {
  CreateSupportRequestRecord,
  SupportRequest,
  SupportRequestStatus,
  SupportRequestType,
} from "./schema";

export interface SupportRequestFilter {
  customerId?: string;
  status?: SupportRequestStatus | "all";
  requestType?: SupportRequestType | "all";
}

export interface SupportRequestRepository {
  findAll(filter?: SupportRequestFilter): Promise<SupportRequest[]>;
  findById(id: string): Promise<SupportRequest | null>;
  findActiveByKeyAndType(
    licenseKeyId: string,
    requestType: SupportRequestType,
  ): Promise<SupportRequest | null>;
  countOpenByCustomer(customerId: string): Promise<number>;
  create(entry: CreateSupportRequestRecord): Promise<SupportRequest>;
  closeByPortal(id: string, customerId: string): Promise<SupportRequest>;
  updateByAdmin(
    id: string,
    patch: {
      status: SupportRequestStatus;
      adminReply: string | null;
      handledBy: string;
      resolvedAt: string | null;
    },
  ): Promise<SupportRequest>;
}

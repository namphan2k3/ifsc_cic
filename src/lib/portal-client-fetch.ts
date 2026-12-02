"use client";

import { toast } from "sonner";

export const PORTAL_TENANT_CHANNEL = "cic-portal-tenant";
export const PORTAL_TENANT_HEADER = "x-portal-customer-id";

export function broadcastPortalTenantSwitch(customerId: string): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(PORTAL_TENANT_CHANNEL);
    channel.postMessage({ type: "tenant_switched", customerId });
    channel.close();
  } catch {
    // Non-blocking fallback on restricted browsers
  }
}

/**
 * Portal mutation fetch wrapper (`BR-4.1.2`):
 * Automatically sends `x-portal-customer-id` on write requests and handles `409 Conflict`
 * (when user switched active company in another browser tab) by reloading cleanly.
 */
export async function portalMutationFetch(
  url: string,
  activeCustomerId: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(PORTAL_TENANT_HEADER, activeCustomerId);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (res.status === 409) {
    let isBusinessConflict = false;
    try {
      const cloned = (await res.clone().json()) as {
        code?: string;
        existingTicketCode?: string;
      };
      if (
        cloned?.code === "DUPLICATE_ACTIVE_TICKET" ||
        Boolean(cloned?.existingTicketCode)
      ) {
        isBusinessConflict = true;
      }
    } catch {
      // Non-JSON 409 falls through to tenant conflict reload
    }

    if (!isBusinessConflict) {
      toast.warning(
        "Đơn vị làm việc vừa được chuyển đổi ở tab khác. Trang đang tải lại để đồng bộ...",
      );
      setTimeout(() => {
        window.location.reload();
      }, 900);
    }
  } else if (res.status === 401) {
    toast.error("Phiên đăng nhập đã hết hạn hoặc tài khoản vừa bị khóa.");
    setTimeout(() => {
      window.location.href = "/api/portal/auth/logout?reason=locked";
    }, 800);
  }

  return res;
}

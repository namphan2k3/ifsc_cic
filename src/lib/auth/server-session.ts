import "server-only";
import { cookies } from "next/headers";
import { loadServerEnv } from "@/lib/env";
import { verifyHmacToken } from "./crypto-session";
import {
  ADMIN_SESSION_COOKIE,
  type AdminSessionPayload,
} from "./admin-session";
import {
  PORTAL_SESSION_COOKIE,
  type PortalSessionPayload,
} from "./portal-session";

export function getServerAdminSession(): AdminSessionPayload | null {
  const env = loadServerEnv();
  const rawToken = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  return verifyHmacToken<AdminSessionPayload>(rawToken, env.ADMIN_SESSION_SECRET);
}

export function getServerPortalSession(): PortalSessionPayload | null {
  const env = loadServerEnv();
  const rawToken = cookies().get(PORTAL_SESSION_COOKIE)?.value;
  const session = verifyHmacToken<PortalSessionPayload>(
    rawToken,
    env.PORTAL_SESSION_SECRET,
  );
  if (!session || !session.customerId) return null;
  return session;
}

export function buildCookieOptions(maxAgeSeconds: number) {
  const env = loadServerEnv();
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: env.NODE_ENV === "production",
    maxAge: maxAgeSeconds,
  };
}

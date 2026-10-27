import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { adminSessionStore } from "@/lib/admin/sessionStore";
import { timingSafeEqualStrings } from "@/lib/security/timingSafeCompare";

const cookieName = "dr_edgar_admin";

/** Password of the demo mode; published in the README and on the login page. */
export const DEMO_ADMIN_PASSWORD = "demo-edgar";

/** Telegram, Google Calendar or a non-mock SMS provider is configured. */
const hasRealIntegrations = () =>
  Boolean((process.env.TELEGRAM_BOT_TOKEN ?? "").trim()) ||
  Boolean((process.env.TELEGRAM_CLIENT_BOT_TOKEN ?? "").trim()) ||
  Boolean((process.env.WHATSAPP_ACCESS_TOKEN ?? "").trim()) ||
  (process.env.GOOGLE_CALENDAR_ENABLED ?? "").trim() === "true" ||
  !["", "mock"].includes((process.env.SMS_PROVIDER ?? "").trim());

/**
 * DEMO_MODE=false forbids it. A production build (next start, server.js)
 * needs DEMO_MODE=true: a server started before its .env is filled in must
 * not open the admin with the published password.
 */
const demoModeAllowed = () => {
  const flag = (process.env.DEMO_MODE ?? "").trim();
  return process.env.NODE_ENV === "production" ? flag === "true" : flag !== "false";
};

/**
 * ADMIN_PASSWORD. The published demo password typed into it (e.g. a copied
 * .env.example) is ignored on a real deployment - real integrations, a
 * production build without DEMO_MODE=true, or DEMO_MODE=false - so the
 * admin stays locked instead of open to everyone.
 */
const configuredPassword = () => {
  const password = (process.env.ADMIN_PASSWORD ?? "").trim();
  if (
    password === DEMO_ADMIN_PASSWORD &&
    (hasRealIntegrations() || !demoModeAllowed())
  ) {
    return "";
  }
  return password;
};

/**
 * Demo mode: a fresh clone without .env.local. The admin then opens with the
 * published DEMO_ADMIN_PASSWORD. It is off as soon as ADMIN_PASSWORD or any
 * real integration is configured (or DEMO_MODE=false), so a real deployment
 * never falls back to a well-known password - the old "admin" default outside
 * production was exactly that problem.
 */
export const isDemoMode = () =>
  !configuredPassword() &&
  !hasRealIntegrations() &&
  demoModeAllowed();


/** The admin password, or an empty string when the admin is disabled. */
export const getAdminPassword = () =>
  configuredPassword() || (isDemoMode() ? DEMO_ADMIN_PASSWORD : "");

export const isAdminPasswordConfigured = () => getAdminPassword().length > 0;

export function verifyAdminPassword(candidate: unknown): boolean {
  const password = getAdminPassword();

  if (!password || typeof candidate !== "string" || !candidate) {
    return false;
  }

  return timingSafeEqualStrings(candidate, password);
}

export async function createAdminSession() {
  const password = getAdminPassword();

  if (!password) {
    throw new Error("Unauthorized");
  }

  const { token, expiresAt } = await adminSessionStore.createSession(password);
  const cookieStore = await cookies();

  cookieStore.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt)
  });
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;

  if (token) {
    await adminSessionStore.revokeSession(token);
  }

  cookieStore.delete(cookieName);
}

export async function isAdminAuthenticated(request?: NextRequest) {
  const password = getAdminPassword();

  if (!password) {
    return false;
  }

  const token = request
    ? request.cookies.get(cookieName)?.value
    : (await cookies()).get(cookieName)?.value;

  if (!token) {
    return false;
  }

  return adminSessionStore.isValidToken(token, password);
}

/**
 * A state-changing request whose browser says it came from another site is
 * refused even with a valid session cookie (defence in depth on top of
 * SameSite=Lax). Requests without these headers (scripts, curl) are not
 * browser CSRF and are let through to the session check.
 */
export function isCrossSiteWrite(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return false;
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return true;
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return origin === "null";
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  try {
    return new URL(origin).host !== host.split(",")[0].trim();
  } catch {
    return true;
  }
}

export async function requireAdmin(request: NextRequest) {
  if (isCrossSiteWrite(request) || !(await isAdminAuthenticated(request))) {
    throw new Error("Unauthorized");
  }
}

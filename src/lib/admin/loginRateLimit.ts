import type { NextRequest } from "next/server";

/**
 * In-memory brute-force guard for the admin login route.
 *
 * The admin password lives in an environment variable and is typically short,
 * so an unthrottled login endpoint is guessable in seconds. State is per
 * process, which is fine here: the app runs as a single instance on top of a
 * file-based store anyway.
 */

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
/**
 * Failures from all clients together. If the address can be faked (a proxy
 * that passes X-Forwarded-For through), new "clients" still cannot guess on:
 * the login pauses for everyone. Signed-in sessions keep working.
 */
const ALL_CLIENTS = "*";
const MAX_FAILURES_ALL = 30;

/** Failure timestamps per client key, newest last. */
const failuresByKey = new Map<string, number[]>();

const prune = (timestamps: number[], now: number) =>
  timestamps.filter((timestamp) => now - timestamp < WINDOW_MS);

export function getClientKey(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (forwardedFor) {
    // The last entry is the one added by our own proxy; earlier entries come
    // from the client and could be faked to dodge the limits.
    const clientIp = forwardedFor.split(",").pop()?.trim();
    if (clientIp) {
      return clientIp;
    }
  }

  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkLoginAllowed(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const own = checkKey(key, MAX_FAILURES);
  return own.allowed ? checkKey(ALL_CLIENTS, MAX_FAILURES_ALL) : own;
}

function checkKey(key: string, maxFailures: number) {
  const now = Date.now();
  const timestamps = prune(failuresByKey.get(key) ?? [], now);

  if (timestamps.length) {
    failuresByKey.set(key, timestamps);
  } else {
    failuresByKey.delete(key);
  }

  if (timestamps.length < maxFailures) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const oldest = timestamps[0];
  const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));

  return { allowed: false, retryAfterSeconds };
}

export function recordLoginFailure(key: string) {
  const now = Date.now();
  for (const name of [key, ALL_CLIENTS]) {
    const timestamps = prune(failuresByKey.get(name) ?? [], now);
    timestamps.push(now);
    failuresByKey.set(name, timestamps);
  }
}

export function clearLoginFailures(key: string) {
  failuresByKey.delete(key);
}

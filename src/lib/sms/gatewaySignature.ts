import { createHmac } from "node:crypto";
import { timingSafeEqualStrings } from "@/lib/security/timingSafeCompare";

const MAX_CLOCK_SKEW_SECONDS = 5 * 60;

/**
 * SMS Gateway for Android signs its webhooks: X-Signature is the hex
 * HMAC-SHA256 of (raw body + X-Timestamp) with the signing key set in the
 * app. Requests older than 5 minutes are refused (no replays).
 */
export function isValidSmsGateSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  key: string,
  nowSeconds = Math.floor(Date.now() / 1000)
) {
  if (!key || !timestamp || !signature) {
    return false;
  }
  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(nowSeconds - sentAt) > MAX_CLOCK_SKEW_SECONDS) {
    return false;
  }
  const expected = createHmac("sha256", key).update(rawBody + timestamp, "utf8").digest("hex");
  return timingSafeEqualStrings(signature.toLowerCase(), expected);
}

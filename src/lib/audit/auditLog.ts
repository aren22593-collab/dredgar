import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";

/**
 * Journal of what was done with client data in the admin: who (the admin
 * session, IP address, browser), when, what (viewed, changed, deleted,
 * exported) and for which client. One JSON line per action in
 * storage/audit-log.jsonl, separate from the data file: it is only ever
 * appended to, and erasing a client does not erase the record that it
 * happened (the entry holds the client id, never the name or phone).
 */

export type AuditAction =
  | "view"
  | "list"
  | "create"
  | "update"
  | "delete"
  | "export"
  | "anonymize"
  | "consent"
  | "import"
  | "message"
  | "archive"
  | "restore";

export type AuditTarget =
  | "client"
  | "clients"
  | "photo"
  | "note"
  | "procedure"
  | "booking"
  | "portfolio"
  | "calendar"
  | "audit";

export type AuditEntry = {
  at: string;
  /** "admin" plus a short fingerprint of the session (the admin has one password). */
  actor: string;
  ip: string;
  userAgent: string;
  action: AuditAction;
  target: AuditTarget;
  clientId?: string;
  /** What exactly: changed field names, photo id, file format. Never personal data. */
  details?: string;
};

const ADMIN_COOKIE = "dr_edgar_admin";
const auditPath = () => path.join(getStorageDirectory(), "audit-log.jsonl");

const sessionFingerprint = (request?: NextRequest) => {
  const token = request?.cookies.get(ADMIN_COOKIE)?.value;
  return token ? createHash("sha256").update(token).digest("hex").slice(0, 8) : "unknown";
};

const clientIp = (request?: NextRequest) =>
  request?.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
  request?.headers.get("x-real-ip")?.trim() ||
  "local";

// Appends are queued so that two lines never interleave.
let queue: Promise<void> = Promise.resolve();

export function recordAudit(
  request: NextRequest | undefined,
  entry: Omit<AuditEntry, "at" | "actor" | "ip" | "userAgent">
): Promise<void> {
  const line: AuditEntry = {
    at: new Date().toISOString(),
    actor: `admin:${sessionFingerprint(request)}`,
    ip: clientIp(request),
    userAgent: (request?.headers.get("user-agent") ?? "").slice(0, 160),
    ...entry
  };
  queue = queue
    .then(async () => {
      await mkdir(path.dirname(auditPath()), { recursive: true });
      await appendFile(auditPath(), `${JSON.stringify(line)}\n`, "utf-8");
    })
    .catch((error) => {
      // The action itself already happened; a failed journal line must not undo it.
      console.error("[audit] could not write the journal", {
        error: error instanceof Error ? error.message : "Unknown error"
      });
    });
  return queue;
}

/** Newest first; optionally only one client's entries. */
export async function readAudit(params: { clientId?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  let raw = "";
  try {
    raw = await readFile(auditPath(), "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const entries: AuditEntry[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line) as AuditEntry;
      if (!params.clientId || entry.clientId === params.clientId) {
        entries.push(entry);
      }
    } catch {
      // A torn last line after a crash: skip it.
    }
  }
  return entries.reverse().slice(0, params.limit ?? 500);
}

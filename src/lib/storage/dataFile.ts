import { mkdir, open, readFile, rename, rm, stat, utimes } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * Message of the error thrown when storage/app-data.json exists but cannot be
 * parsed. Stable: the API maps it to the "storage_corrupted" code.
 */
export const STORAGE_CORRUPTED = "Storage file is damaged";

export class StorageCorruptedError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string
  ) {
    super(STORAGE_CORRUPTED);
    this.name = "StorageCorruptedError";
  }
}

/** How to recover, printed to the server log next to the error. */
export const corruptedStorageHelp = (filePath: string, backupDirectory: string) =>
  [
    `[storage] ${filePath} is damaged and was NOT overwritten.`,
    "The app refuses to work with it so that no data is lost.",
    "To recover: stop the app, copy the newest good backup",
    `  from ${backupDirectory} (app-data-YYYY-MM-DD.json)`,
    `  over ${filePath}, then start the app again.`,
    "Keep the damaged file: it may still be repairable by hand."
  ].join("\n");

/**
 * Parses the data file. Anything but a JSON object is treated as damage: an
 * empty file (a write cut short), broken JSON, or an array/string. The caller
 * must not replace the file with defaults in that case.
 */
export function parseDataFile<T extends object>(raw: string, filePath: string): T {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new StorageCorruptedError(
      filePath,
      error instanceof Error ? error.message : "invalid JSON"
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new StorageCorruptedError(filePath, "not a JSON object");
  }

  return parsed as T;
}

export const STORAGE_BUSY = "Storage is busy";

/** Changes whenever the file is replaced (every write is a rename: a new inode). "" = no file. */
export async function fileSignature(filePath: string): Promise<string> {
  try {
    const info = await stat(filePath, { bigint: true });
    return `${info.ino}:${info.mtimeNs}:${info.size}`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
}

const LOCK_STALE_MS = 20_000;
const LOCK_WAIT_MS = 45_000;

/**
 * Runs `run` while holding `<file>.lock`, so that of several server processes
 * (shared hosting starts more than one) only one changes the file at a time.
 * The lock is a folder: creating it either succeeds or fails, nothing between.
 * Its time is refreshed while held; one left by a killed process expires.
 */
export async function withFileLock<T>(filePath: string, run: () => Promise<T>): Promise<T> {
  const lock = `${filePath}.lock`;
  const deadline = Date.now() + LOCK_WAIT_MS;
  await mkdir(path.dirname(filePath), { recursive: true });

  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST" && code !== "EPERM" && code !== "EACCES") throw error;
    }
    const info = await stat(lock).catch(() => null);
    if (info && Date.now() - info.mtimeMs > LOCK_STALE_MS) {
      // Renamed first: of several waiting processes only one removes it.
      const abandoned = `${lock}.${randomUUID()}`;
      await rename(lock, abandoned).then(() => rm(abandoned, { recursive: true, force: true }), () => undefined);
      continue;
    }
    if (Date.now() > deadline) throw new Error(STORAGE_BUSY);
    await sleep(15 + Math.random() * 25);
  }

  const alive = setInterval(() => {
    const now = new Date();
    utimes(lock, now, now).catch(() => undefined);
  }, 4_000);
  alive.unref();
  try {
    return await run();
  } finally {
    clearInterval(alive);
    await rm(lock, { recursive: true, force: true });
  }
}

/**
 * Whether this process holds the lease in `leaseFile` (taken or renewed now for
 * `ttlMs`). Used so that only one server process runs the scheduler.
 */
export async function holdLease(leaseFile: string, owner: string, ttlMs: number, now = Date.now()): Promise<boolean> {
  return withFileLock(leaseFile, async () => {
    let lease: { owner?: string; until?: number } = {};
    try {
      lease = JSON.parse(await readFile(leaseFile, "utf-8"));
    } catch {
      // No lease yet, or unreadable: free.
    }
    if (lease.owner && lease.owner !== owner && (lease.until ?? 0) > now) return false;
    await writeFileAtomic(leaseFile, JSON.stringify({ owner, until: now + ttlMs }));
    return true;
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Writes a file so that it is either the old or the new content, never half
 * of it: write a temp file in the same folder, flush it to disk, then rename
 * it over the target. On Windows a rename can fail for a moment while an
 * antivirus or backup tool holds the target, so it is retried briefly.
 */
export async function writeFileAtomic(filePath: string, content: string | Buffer) {
  const tempPath = path.join(
    path.dirname(filePath),
    `${path.basename(filePath)}.${randomUUID()}.tmp`
  );
  const handle = await open(tempPath, "w");

  try {
    await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }

  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(tempPath, filePath);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 5 || (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES")) {
        await rm(tempPath, { force: true });
        throw error;
      }
      await sleep(50 * attempt);
    }
  }
}

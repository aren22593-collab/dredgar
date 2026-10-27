import { open, rename, rm } from "node:fs/promises";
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

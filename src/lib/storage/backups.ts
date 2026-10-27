import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { encryptBackup, getBackupEncryptionKey } from "./backupCrypto";
import { parseDataFile, writeFileAtomic } from "./dataFile";

/** How many daily copies are kept unless BACKUP_KEEP_DAYS says otherwise. */
export const DEFAULT_BACKUP_KEEP_DAYS = 30;

const backupNamePattern = /^app-data-(\d{4}-\d{2}-\d{2})\.json(\.enc)?$/;

/** Encrypted copies end in .json.enc; plain .json only when no password is set. */
export const backupFileName = (date: string, encrypted = true) =>
  `app-data-${date}.json${encrypted ? ".enc" : ""}`;

/** Where daily copies go: BACKUP_DIR, or storage/backups next to the data. */
export const getBackupDirectory = (dataDirectory: string) =>
  (process.env.BACKUP_DIR ?? "").trim() || path.join(dataDirectory, "backups");

export const getBackupKeepDays = () => {
  const value = Number((process.env.BACKUP_KEEP_DAYS ?? "").trim());
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_BACKUP_KEEP_DAYS;
};

const backupDateOf = (name: string) => backupNamePattern.exec(name)?.[1] ?? "";

/** Backup file names to delete so that only the newest `keep` days stay. */
export function backupsToPrune(fileNames: string[], keep: number): string[] {
  const backups = fileNames.filter((name) => backupNamePattern.test(name));
  const keptDays = new Set(
    [...new Set(backups.map(backupDateOf))].sort().reverse().slice(0, keep)
  );
  return backups.filter((name) => !keptDays.has(backupDateOf(name))).sort();
}

export type DailyBackupResult =
  | { status: "created"; file: string; pruned: string[]; encrypted: boolean }
  | { status: "exists"; file: string }
  | { status: "no-data" };

/**
 * One copy of the data file per clinic day (`date`, YYYY-MM-DD). A copy is
 * made only from a file that parses - a damaged file never replaces a good
 * backup - and only the newest `keep` copies are kept. The copy is encrypted
 * with BACKUP_ENCRYPTION_KEY; without it the copy is plain JSON and a warning
 * is logged (a backup that exists beats no backup at all).
 */
export async function createDailyBackup(params: {
  dataPath: string;
  backupDirectory: string;
  date: string;
  keep?: number;
  /** Defaults to BACKUP_ENCRYPTION_KEY. */
  password?: string;
}): Promise<DailyBackupResult> {
  const { dataPath, backupDirectory, date } = params;
  const keep = params.keep ?? getBackupKeepDays();
  const password = params.password ?? getBackupEncryptionKey();
  const encrypted = Boolean(password);
  const target = path.join(backupDirectory, backupFileName(date, encrypted));

  await mkdir(backupDirectory, { recursive: true });
  const existing = await readdir(backupDirectory);

  const today = existing.find((name) => backupDateOf(name) === date);
  if (today) {
    return { status: "exists", file: path.join(backupDirectory, today) };
  }

  let raw: string;
  try {
    raw = await readFile(dataPath, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { status: "no-data" };
    }
    throw error;
  }

  // Throws StorageCorruptedError for a damaged file: nothing is copied.
  parseDataFile(raw, dataPath);
  if (encrypted) {
    await writeFileAtomic(target, encryptBackup(raw, password));
  } else {
    console.warn(
      "[backup] BACKUP_ENCRYPTION_KEY is not set: today's backup is NOT encrypted. Set it in .env.local."
    );
    await writeFileAtomic(target, raw);
  }

  const pruned = backupsToPrune([...existing, path.basename(target)], keep);
  for (const name of pruned) {
    await rm(path.join(backupDirectory, name), { force: true });
  }

  return { status: "created", file: target, pruned, encrypted };
}

import { chmod, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { withFileLock, writeFileAtomic } from "@/lib/storage/dataFile";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";

/**
 * The connection to the doctor's Instagram. It has the access key, so it is
 * kept in its own file next to the data (never in the data file, its exports
 * or the admin's answers).
 */
export type InstagramConnection = {
  token: string;
  username: string;
  /** Posts made before this moment are not brought by themselves. */
  connectedAt: string;
  refreshedAt: string;
  /** Last try to renew the key (a failing one is not repeated every pass). */
  refreshTriedAt?: string;
  lastSyncAt?: string;
  lastError?: string;
  /** Posts already brought (also deleted ones, so they do not come back). */
  importedIds: string[];
};

const file = () => path.join(getStorageDirectory(), "instagram.json");

export async function readInstagramConnection(): Promise<InstagramConnection | null> {
  try {
    const value = JSON.parse(await readFile(file(), "utf8")) as InstagramConnection;
    return value.token ? { ...value, importedIds: value.importedIds ?? [] } : null;
  } catch {
    return null;
  }
}

/** Changes the freshest copy under a lock; null from `change` leaves it as it is. */
export async function updateInstagramConnection(
  change: (current: InstagramConnection | null) => InstagramConnection | null
) {
  await mkdir(getStorageDirectory(), { recursive: true });
  await withFileLock(file(), async () => {
    const next = change(await readInstagramConnection());
    if (next) {
      await writeFileAtomic(file(), JSON.stringify({ ...next, importedIds: next.importedIds.slice(-1000) }));
      await chmod(file(), 0o600).catch(() => undefined);
    }
  });
}

export async function removeInstagramConnection() {
  await withFileLock(file(), () => rm(file(), { force: true }));
}

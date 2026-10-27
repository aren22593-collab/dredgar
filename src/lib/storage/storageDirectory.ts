import path from "node:path";

/**
 * Folder with the data file, client photos and admin sessions: STORAGE_DIR,
 * or ./storage of the app. Set STORAGE_DIR on a server to keep the data
 * outside the code folder (updates then never touch it).
 */
export const getStorageDirectory = () =>
  (process.env.STORAGE_DIR ?? "").trim() || path.join(process.cwd(), "storage");

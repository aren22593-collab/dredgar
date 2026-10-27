/**
 * npx tsx scripts/decrypt-backup.ts storage/backups/app-data-2026-10-18.json.enc [out.json]
 *
 * Decrypts a daily backup with BACKUP_ENCRYPTION_KEY (taken from the
 * environment or from .env.local). Writes the JSON next to it (or to out.json);
 * to restore, stop the app and put that file in place of storage/app-data.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decryptBackup, getBackupEncryptionKey } from "@/lib/storage/backupCrypto";

if (!process.env.BACKUP_ENCRYPTION_KEY && existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const [input, output] = process.argv.slice(2);
if (!input) {
  console.error("Usage: npx tsx scripts/decrypt-backup.ts <backup.json.enc> [out.json]");
  process.exit(1);
}

const password = getBackupEncryptionKey();
if (!password) {
  console.error("BACKUP_ENCRYPTION_KEY is not set (environment or .env.local).");
  process.exit(1);
}

const target = output ?? path.join(path.dirname(input), path.basename(input).replace(/\.enc$/, ".decrypted.json"));
writeFileSync(target, decryptBackup(readFileSync(input), password));
console.log(`Decrypted to ${target}`);

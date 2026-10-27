import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * Daily backups hold every client's personal and health data, so they are
 * encrypted with the password from BACKUP_ENCRYPTION_KEY (AES-256-GCM, the key
 * derived with scrypt and a random salt per file). Without that password a
 * backup cannot be read; GCM also refuses a file that was changed.
 *
 * File layout: MAGIC | salt (16) | iv (12) | auth tag (16) | ciphertext.
 */
const MAGIC = Buffer.from("EDGARBK1", "ascii");
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export class BackupDecryptionError extends Error {}

/** The password, or "" when it is not set. */
export const getBackupEncryptionKey = () => (process.env.BACKUP_ENCRYPTION_KEY ?? "").trim();

const deriveKey = (password: string, salt: Buffer) => scryptSync(password, salt, 32);

export function encryptBackup(plain: string, password: string): Buffer {
  if (!password) {
    throw new Error("BACKUP_ENCRYPTION_KEY is empty");
  }
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(password, salt), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf-8"), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), encrypted]);
}

export const isEncryptedBackup = (content: Buffer) =>
  content.length > MAGIC.length && content.subarray(0, MAGIC.length).equals(MAGIC);

export function decryptBackup(content: Buffer, password: string): string {
  if (!isEncryptedBackup(content)) {
    throw new BackupDecryptionError("Not an encrypted backup");
  }
  const header = MAGIC.length;
  const salt = content.subarray(header, header + SALT_LENGTH);
  const iv = content.subarray(header + SALT_LENGTH, header + SALT_LENGTH + IV_LENGTH);
  const tagStart = header + SALT_LENGTH + IV_LENGTH;
  const tag = content.subarray(tagStart, tagStart + TAG_LENGTH);
  const body = content.subarray(tagStart + TAG_LENGTH);

  try {
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(password, salt), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf-8");
  } catch {
    throw new BackupDecryptionError("Wrong BACKUP_ENCRYPTION_KEY or a damaged backup");
  }
}

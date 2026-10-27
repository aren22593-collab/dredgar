import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compressImage, formatOfExtension } from "@/lib/images/compressImage";

export type CompressReport = {
  file: string;
  before: number;
  after: number;
  status: "compressed" | "kept" | "failed";
};

/**
 * Shrinks the already uploaded images in `directory` in place: same file name
 * and format, so the URLs saved in the data file keep working. The whole
 * directory is copied to `snapshotDirectory` first. A file is rewritten only
 * when the result is smaller; a file that cannot be decoded is left alone.
 */
export async function compressExistingImages(directory: string, snapshotDirectory: string) {
  const report: CompressReport[] = [];
  if (!existsSync(directory)) {
    return report;
  }

  mkdirSync(snapshotDirectory, { recursive: true });
  cpSync(directory, snapshotDirectory, { recursive: true });

  for (const name of readdirSync(directory).sort()) {
    const fullPath = path.join(directory, name);
    const format = formatOfExtension(path.extname(name));
    if (!format || !statSync(fullPath).isFile()) {
      continue;
    }

    const original = readFileSync(fullPath);
    try {
      const result = await compressImage(original, format);
      const wasLarge = original.length > result.buffer.length;
      if (wasLarge) {
        writeFileSync(fullPath, result.buffer);
      }
      report.push({
        file: name,
        before: original.length,
        after: wasLarge ? result.buffer.length : original.length,
        status: wasLarge ? "compressed" : "kept"
      });
    } catch {
      report.push({ file: name, before: original.length, after: original.length, status: "failed" });
    }
  }

  return report;
}

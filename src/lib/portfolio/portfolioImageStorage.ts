import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  allowedExtensionsByMimeType,
  hasValidImageSignature,
  imageTypeByExtension
} from "@/lib/images/imageTypes";
import { compressImage } from "@/lib/images/compressImage";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";

// The raw upload may be large (phone photos); it is shrunk before saving.
const MAX_PORTFOLIO_IMAGE_SIZE = 20 * 1024 * 1024;
const uploadDirectory = path.join(process.cwd(), "public", "uploads", "portfolio");
// Names produced by savePortfolioImageFile (plus older hand-placed files):
// no path separators, no dot-dot, only a known image extension.
const safeFileNamePattern = /^[A-Za-z0-9][A-Za-z0-9_-]*\.(jpe?g|png|webp)$/i;

/**
 * Public URL prefix for uploaded portfolio images.
 *
 * `next start` serves only files that were in public/ at build time, so an
 * image uploaded later answered 404 under /uploads/portfolio/ and the card
 * showed its empty (champagne) background instead. Uploads are therefore
 * served by the route handler at /media/portfolio/[fileName], which reads the
 * directory on every request. Old /uploads/portfolio/ URLs keep working via a
 * fallback rewrite in next.config.mjs.
 */
export const PORTFOLIO_MEDIA_PREFIX = "/media/portfolio/";

export class PortfolioImageValidationError extends Error {}

export async function readPortfolioImageFile(fileName: string) {
  if (!safeFileNamePattern.test(fileName)) {
    return null;
  }

  try {
    const buffer = await readFile(path.join(uploadDirectory, fileName));
    return {
      buffer,
      contentType:
        imageTypeByExtension.get(path.extname(fileName).toLowerCase()) ??
        "application/octet-stream"
    };
  } catch {
    return null;
  }
}

export async function savePortfolioImageFile(file: File) {
  if (file.size <= 0 || file.size > MAX_PORTFOLIO_IMAGE_SIZE) {
    throw new PortfolioImageValidationError("File too large");
  }

  const extension = path.extname(file.name).toLowerCase();
  const allowedExtensions = allowedExtensionsByMimeType.get(file.type);
  if (!allowedExtensions?.includes(extension)) {
    throw new PortfolioImageValidationError("Invalid file type");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(file.type, buffer)) {
    throw new PortfolioImageValidationError("Invalid file type");
  }

  // Every upload is stored as WebP, at most 1600 px on the long side.
  let compressed: Buffer;
  try {
    compressed = (await compressImage(buffer, "webp")).buffer;
  } catch {
    throw new PortfolioImageValidationError("Invalid file type");
  }

  const fileName = `portfolio_${Date.now()}_${randomUUID().slice(0, 8)}.webp`;
  const targetPath = path.join(uploadDirectory, fileName);

  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(targetPath, compressed);

  return {
    fileName,
    url: `${PORTFOLIO_MEDIA_PREFIX}${fileName}`
  };
}

/**
 * Moves an uploaded image no portfolio item uses any more (deleted or
 * replaced in the admin) to <storage>/portfolio-deleted/, outside public/ so
 * it is never served again (a client may have withdrawn consent). It can be
 * put back by hand if the doctor deleted it by mistake.
 */
export async function archivePortfolioImageByUrl(url: string) {
  const fileName = url.split("/").pop() ?? "";
  if (!/^\/(media|uploads)\/portfolio\//.test(url) || !safeFileNamePattern.test(fileName)) {
    return false;
  }
  const archiveDirectory = path.join(getStorageDirectory(), "portfolio-deleted");
  const source = path.join(uploadDirectory, fileName);
  const target = path.join(archiveDirectory, fileName);
  await mkdir(archiveDirectory, { recursive: true });
  try {
    await rename(source, target);
    return true;
  } catch (error) {
    // STORAGE_DIR on another disk: rename cannot cross devices.
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") {
      return false;
    }
    await copyFile(source, target);
    await rm(source, { force: true });
    return true;
  }
}

/** Deletes an uploaded portfolio image by its URL (/media/portfolio/... or /uploads/portfolio/...). */
export async function deletePortfolioImageByUrl(url: string) {
  const fileName = url.split("/").pop() ?? "";
  if (!/^\/(media|uploads)\/portfolio\//.test(url) || !safeFileNamePattern.test(fileName)) {
    return false;
  }
  await rm(path.join(uploadDirectory, fileName), { force: true });
  return true;
}

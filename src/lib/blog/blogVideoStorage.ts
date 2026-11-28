import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";

/**
 * Videos of the doctor's blog. They are kept in STORAGE_DIR/blog-media (with
 * the data file, so a new deploy does not lose them) and served by
 * /media/blog/[fileName] with Range support (phones need it to play and seek).
 * Uploads are streamed to disk, never held in memory whole.
 */

export const MAX_BLOG_VIDEO_SIZE = 200 * 1024 * 1024;
export const BLOG_VIDEO_PREFIX = "/media/blog/";

const videoTypes = new Map<string, { extension: string; contentType: string }>([
  ["video/mp4", { extension: ".mp4", contentType: "video/mp4" }],
  ["video/webm", { extension: ".webm", contentType: "video/webm" }],
  ["video/quicktime", { extension: ".mov", contentType: "video/quicktime" }]
]);

const contentTypeByExtension = new Map<string, string>([
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".mov", "video/quicktime"]
]);

export const safeBlogVideoName = /^[A-Za-z0-9][A-Za-z0-9_-]*\.(mp4|webm|mov)$/;

export class BlogVideoValidationError extends Error {}

const videoDirectory = () => path.join(getStorageDirectory(), "blog-media");

/** MP4/MOV have "ftyp" at byte 4; WebM starts with the EBML magic 1A 45 DF A3. */
export function hasVideoSignature(head: Uint8Array, contentType: string): boolean {
  if (contentType === "video/webm") {
    return head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3;
  }
  return head.length >= 8 && String.fromCharCode(head[4], head[5], head[6], head[7]) === "ftyp";
}

/** Streams the request body to a new file; checks type, signature and size. */
export async function saveBlogVideo(
  body: ReadableStream<Uint8Array> | null,
  contentType: string,
  declaredLength: number
): Promise<{ url: string }> {
  const type = videoTypes.get(contentType.split(";")[0].trim().toLowerCase());
  if (!type) {
    throw new BlogVideoValidationError("Invalid file type");
  }
  if (!body || declaredLength > MAX_BLOG_VIDEO_SIZE) {
    throw new BlogVideoValidationError(body ? "File too large" : "Invalid file type");
  }

  const directory = videoDirectory();
  await mkdir(directory, { recursive: true });
  const fileName = `${randomUUID()}${type.extension}`;
  const finalPath = path.join(directory, fileName);
  const tempPath = `${finalPath}.part`;
  const output = createWriteStream(tempPath, { flags: "wx" });
  const reader = body.getReader();
  let written = 0;
  let head = new Uint8Array(0);

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      written += value.length;
      if (written > MAX_BLOG_VIDEO_SIZE) {
        throw new BlogVideoValidationError("File too large");
      }
      if (head.length < 16) {
        const merged = new Uint8Array(Math.min(16, head.length + value.length));
        merged.set(head);
        merged.set(value.subarray(0, merged.length - head.length), head.length);
        head = merged;
      }
      if (!output.write(value)) {
        await new Promise<void>((resolve) => output.once("drain", () => resolve()));
      }
    }
    await new Promise<void>((resolve, reject) => output.end((error?: Error | null) => (error ? reject(error) : resolve())));
    if (written === 0 || !hasVideoSignature(head, type.contentType)) {
      throw new BlogVideoValidationError("Invalid file type");
    }
    await rename(tempPath, finalPath);
    return { url: `${BLOG_VIDEO_PREFIX}${fileName}` };
  } catch (error) {
    output.destroy();
    await reader.cancel().catch(() => undefined);
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** File info for serving, or null for an unknown or unsafe name. */
export async function blogVideoFile(fileName: string) {
  if (!safeBlogVideoName.test(fileName)) return null;
  const filePath = path.join(videoDirectory(), fileName);
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return null;
    return {
      filePath,
      size: info.size,
      contentType: contentTypeByExtension.get(path.extname(fileName)) ?? "application/octet-stream"
    };
  } catch {
    return null;
  }
}

/** Reads bytes [start, end] (inclusive) of a video file. */
export async function readBlogVideoRange(filePath: string, start: number, end: number) {
  const handle = await open(filePath, "r");
  try {
    const length = end - start + 1;
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, start);
    return buffer;
  } finally {
    await handle.close();
  }
}

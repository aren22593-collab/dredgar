import sharp from "sharp";

/**
 * Portfolio photos come straight from phones and cameras (2–5 MB, 4000 px).
 * The site never shows them wider than ~1200 px, so they are shrunk to
 * MAX_IMAGE_SIDE on the long side and re-encoded at IMAGE_QUALITY. sharp drops
 * EXIF/GPS by default; `rotate()` first applies the EXIF orientation so the
 * picture is not turned sideways once the tag is gone.
 */
export const MAX_IMAGE_SIDE = 1600;
export const IMAGE_QUALITY = 80;

export type CompressFormat = "webp" | "jpeg" | "png";

export type CompressedImage = {
  buffer: Buffer;
  format: CompressFormat;
  width: number;
  height: number;
};

export async function compressImage(
  input: Buffer,
  format: CompressFormat = "webp"
): Promise<CompressedImage> {
  let pipeline = sharp(input, { failOn: "error" })
    .rotate()
    .resize({
      width: MAX_IMAGE_SIDE,
      height: MAX_IMAGE_SIDE,
      fit: "inside",
      withoutEnlargement: true
    });

  if (format === "webp") {
    pipeline = pipeline.webp({ quality: IMAGE_QUALITY });
  } else if (format === "jpeg") {
    pipeline = pipeline.jpeg({ quality: IMAGE_QUALITY, mozjpeg: true });
  } else {
    // PNG keeps its format (and transparency); a palette cuts photos a lot.
    pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: IMAGE_QUALITY });
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { buffer: data, format, width: info.width, height: info.height };
}

export const formatOfExtension = (extension: string): CompressFormat | null => {
  const lower = extension.toLowerCase();
  if (lower === ".jpg" || lower === ".jpeg") return "jpeg";
  if (lower === ".png") return "png";
  if (lower === ".webp") return "webp";
  return null;
};

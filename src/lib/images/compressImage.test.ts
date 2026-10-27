import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { compressImage, MAX_IMAGE_SIDE } from "./compressImage";
import { compressExistingImages } from "@/lib/portfolio/compressExisting";

const noisyPhoto = async (width: number, height: number) => {
  // Random pixels compress badly, like a real photo.
  const pixels = Buffer.alloc(width * height * 3);
  for (let index = 0; index < pixels.length; index += 1) {
    pixels[index] = Math.floor(Math.random() * 256);
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).jpeg({ quality: 100 }).toBuffer();
};

describe("image compression", () => {
  it("fits a large photo into 1600 px and stores it as WebP", async () => {
    const result = await compressImage(await noisyPhoto(3200, 2000), "webp");
    expect(result.width).toBe(MAX_IMAGE_SIDE);
    expect(result.height).toBe(1000);
    const meta = await sharp(result.buffer).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
  });

  it("does not enlarge small images", async () => {
    const result = await compressImage(await noisyPhoto(400, 300), "jpeg");
    expect([result.width, result.height]).toEqual([400, 300]);
  });

  it("rejects something that is not an image", async () => {
    await expect(compressImage(Buffer.from("not an image"))).rejects.toThrow();
  });

  it("shrinks existing files in place after copying them to a snapshot", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "portfolio-"));
    const snapshot = path.join(mkdtempSync(path.join(tmpdir(), "snap-")), "before");
    const original = await noisyPhoto(2400, 1800);
    writeFileSync(path.join(dir, "a.jpg"), original);
    writeFileSync(path.join(dir, "broken.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0x00]));
    writeFileSync(path.join(dir, ".gitkeep"), "");

    const report = await compressExistingImages(dir, snapshot);

    expect(report.find((item) => item.file === "a.jpg")?.status).toBe("compressed");
    expect(report.find((item) => item.file === "broken.jpg")?.status).toBe("failed");
    const meta = await sharp(readFileSync(path.join(dir, "a.jpg"))).metadata();
    expect([meta.format, meta.width]).toEqual(["jpeg", MAX_IMAGE_SIDE]);
    expect(readFileSync(path.join(snapshot, "a.jpg")).equals(original)).toBe(true);
    expect(readdirSync(snapshot).sort()).toEqual([".gitkeep", "a.jpg", "broken.jpg"]);
  });
});

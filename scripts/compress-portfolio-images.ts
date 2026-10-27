/**
 * npx tsx scripts/compress-portfolio-images.ts
 *
 * One-time shrinking of portfolio images uploaded before compression existed
 * (public/uploads/portfolio and the photo on the main page, public/images):
 * at most 1600 px on the long side, quality 80, same file names and formats.
 * Everything is first copied to storage/snapshots/before-image-compress-<time>/.
 * The data file is not touched, so the app may keep running.
 */
import path from "node:path";
import { compressExistingImages } from "@/lib/portfolio/compressExisting";

const pad = (value: number) => String(value).padStart(2, "0");
const now = new Date();
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
const root = process.cwd();
const snapshotRoot = path.join(root, "storage", "snapshots", `before-image-compress-${stamp}`);

const targets = [
  { dir: path.join(root, "public", "uploads", "portfolio"), snapshot: "uploads-portfolio" },
  { dir: path.join(root, "public", "images"), snapshot: "images" }
];

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

async function main() {
  let totalBefore = 0;
  let totalAfter = 0;
  for (const target of targets) {
    const report = await compressExistingImages(target.dir, path.join(snapshotRoot, target.snapshot));
    for (const item of report) {
      totalBefore += item.before;
      totalAfter += item.after;
      console.log(`${item.status.padEnd(10)} ${item.file}: ${mb(item.before)} -> ${mb(item.after)}`);
    }
  }

  console.log(`Total: ${mb(totalBefore)} -> ${mb(totalAfter)}. Snapshot: ${snapshotRoot}`);
}

void main();

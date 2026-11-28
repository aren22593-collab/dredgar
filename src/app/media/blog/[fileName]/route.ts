import { NextResponse, type NextRequest } from "next/server";
import { blogVideoFile, readBlogVideoRange } from "@/lib/blog/blogVideoStorage";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ fileName: string }> };

/** Largest piece sent for one Range request (the player asks for the rest). */
const CHUNK = 2 * 1024 * 1024;

/**
 * Serves blog videos with HTTP Range support: iPhones refuse to play a video
 * without it, and every player needs it to seek. Names are unique per upload,
 * so the answer is cached forever.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const { fileName } = await context.params;
  const file = await blogVideoFile(fileName);
  if (!file) {
    return new NextResponse("Not found", { status: 404 });
  }

  const headers = {
    "Content-Type": file.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff"
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");

  let start = 0;
  let end = Math.min(file.size - 1, CHUNK - 1);
  if (range) {
    if (range[1] === "" && range[2] !== "") {
      // "bytes=-N": the last N bytes.
      start = Math.max(0, file.size - Number(range[2]));
      end = file.size - 1;
    } else {
      start = Number(range[1] || 0);
      end = range[2] ? Number(range[2]) : start + CHUNK - 1;
    }
    end = Math.min(end, file.size - 1, start + CHUNK - 1);
    if (start >= file.size || start > end) {
      return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${file.size}` } });
    }
  } else if (file.size <= CHUNK) {
    end = file.size - 1;
  }

  const buffer = await readBlogVideoRange(file.filePath, start, end);
  const partial = Boolean(range) || end < file.size - 1;
  return new NextResponse(new Uint8Array(buffer), {
    status: partial ? 206 : 200,
    headers: {
      ...headers,
      "Content-Length": String(buffer.length),
      ...(partial ? { "Content-Range": `bytes ${start}-${end}/${file.size}` } : {})
    }
  });
}

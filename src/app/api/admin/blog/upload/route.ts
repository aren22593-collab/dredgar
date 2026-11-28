import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { BlogVideoValidationError, saveBlogVideo } from "@/lib/blog/blogVideoStorage";

export const runtime = "nodejs";

/**
 * A blog video: the file itself is the request body (Content-Type = the
 * video's type), so a big video is streamed to disk instead of being held in
 * memory. Photos go through /api/admin/portfolio/upload (shrunk there).
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const saved = await saveBlogVideo(
      request.body,
      request.headers.get("content-type") ?? "",
      Number(request.headers.get("content-length") ?? 0)
    );
    return ok({ success: true, url: saved.url });
  } catch (error) {
    if (error instanceof BlogVideoValidationError) {
      return NextResponse.json(
        {
          success: false,
          code: error.message === "File too large" ? "file_too_large" : "invalid_file_type",
          message: error.message
        },
        { status: 400 }
      );
    }
    return errorResponse(error);
  }
}

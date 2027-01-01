import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { syncInstagram } from "@/lib/instagram/instagramSync";

export const runtime = "nodejs";

const schema = z.object({ latest: z.number().int().min(0).max(25).optional() });

/** "Check now": new posts, and with `latest` also that many of the last ones. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const { latest } = schema.parse(await request.json().catch(() => ({})));
    return ok({ success: true, ...(await syncInstagram({ latest })) });
  } catch (error) {
    return errorResponse(error);
  }
}

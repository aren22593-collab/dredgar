import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { openStage, takeStage } from "@/lib/import/importStage";

/** Opens a one-time ticket (see lib/import/importStage.ts). */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    return ok({ success: true, ticket: openStage() });
  } catch (error) {
    return errorResponse(error);
  }
}

/** The data sent with the ticket; readable once, by the admin only. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const payload = takeStage();
    if (payload === null) {
      return NextResponse.json({ success: false, code: "nothing_staged", error: "Nothing staged" }, { status: 404 });
    }
    return new NextResponse(payload, { headers: { "Content-Type": "application/json; charset=utf-8" } });
  } catch (error) {
    return errorResponse(error);
  }
}

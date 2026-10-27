import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { anonymizeClient } from "@/lib/clients/clientPrivacy";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ clientId: string }>;
};

/**
 * "Delete / anonymize client". Needs { confirm: true }: the admin shows a
 * confirmation first. The journal keeps that it happened and how much was
 * removed, never who the client was.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { confirm?: unknown };

    if (body.confirm !== true) {
      throw new Error("Anonymize confirmation required");
    }

    const summary = await anonymizeClient(clientId);
    if (!summary) {
      return NextResponse.json(
        { success: false, code: "client_not_found", message: "Client not found" },
        { status: 404 }
      );
    }

    await recordAudit(request, {
      action: "anonymize",
      target: "client",
      clientId,
      details: Object.entries(summary)
        .map(([key, value]) => `${key}:${value}`)
        .join(",")
    });
    return ok({ success: true, summary });
  } catch (error) {
    return errorResponse(error);
  }
}

import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse } from "@/lib/api/responses";
import { buildClientDataArchive } from "@/lib/clients/clientPrivacy";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ clientId: string }>;
};

/** "Download all client data": a ZIP for the client's access request. */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    const archive = await buildClientDataArchive(clientId);

    if (!archive) {
      return NextResponse.json(
        { success: false, code: "client_not_found", message: "Client not found" },
        { status: 404 }
      );
    }

    await recordAudit(request, { action: "export", target: "client", clientId, details: "all data (zip)" });
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(new Uint8Array(archive.buffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="client-${clientId}-${date}.zip"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}

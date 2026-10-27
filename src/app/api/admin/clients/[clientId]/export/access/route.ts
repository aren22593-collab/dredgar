import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse } from "@/lib/api/responses";
import {
  buildExportDownloadResponse,
  getExportScopeFromRequest
} from "@/lib/exports/exportResponse";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ clientId: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { clientId } = await context.params;
    await recordAudit(request, { action: "export", target: "client", clientId, details: "access" });
    return buildExportDownloadResponse(
      "access",
      getExportScopeFromRequest(request, clientId)
    );
  } catch (error) {
    return errorResponse(error);
  }
}

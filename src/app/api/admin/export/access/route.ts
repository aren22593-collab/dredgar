import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse } from "@/lib/api/responses";
import {
  buildExportDownloadResponse,
  getExportScopeFromRequest
} from "@/lib/exports/exportResponse";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    await recordAudit(request, { action: "export", target: "clients", details: "access" });
    return buildExportDownloadResponse(
      "access",
      getExportScopeFromRequest(request)
    );
  } catch (error) {
    return errorResponse(error);
  }
}

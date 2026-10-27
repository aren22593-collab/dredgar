import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { readAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";

export const runtime = "nodejs";

/** The activity log, newest first; ?clientId= narrows it to one client. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const clientId = request.nextUrl.searchParams.get("clientId") ?? undefined;
    const entries = await readAudit({ clientId, limit: 1000 });
    // Names for the entries whose client still exists (erased ones show as deleted).
    const data = await appRepository.getData();
    const ids = new Set(entries.map((entry) => entry.clientId).filter(Boolean));
    const clientNames = Object.fromEntries(
      data.clients.filter((client) => ids.has(client.id)).map((client) => [client.id, client.fullName])
    );
    return ok({ entries, clientNames });
  } catch (error) {
    return errorResponse(error);
  }
}

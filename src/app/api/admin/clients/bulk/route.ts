import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import {
  applyClientBulkAction,
  archiveInactiveClients,
  inactiveClientIds
} from "@/lib/clients/clientBulkActions";
import { appRepository } from "@/lib/repositories/appRepository";

const bulkSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["archive", "restore", "blacklist", "unblacklist"]),
    clientIds: z.array(z.string().trim().min(1).max(200)).min(1).max(20_000)
  }),
  z.object({ action: z.literal("archiveInactive") })
]);

/** How many clients "Remove all inactive" would archive (for the confirmation). */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await appRepository.getData();
    return ok({ inactiveCount: inactiveClientIds(data).length });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const payload = bulkSchema.parse(await request.json());

    if (payload.action === "archiveInactive") {
      const archived = await archiveInactiveClients();
      await recordAudit(request, { action: "archive", target: "clients", details: `inactive: ${archived.length}` });
      return ok({ success: true, changed: archived.length });
    }

    const changed = await applyClientBulkAction(payload.action, payload.clientIds);
    await recordAudit(request, {
      action: payload.action === "archive" ? "archive" : payload.action === "restore" ? "restore" : "update",
      target: "clients",
      details: `${payload.action}: ${changed}`
    });
    return ok({ success: true, changed });
  } catch (error) {
    return errorResponse(error);
  }
}

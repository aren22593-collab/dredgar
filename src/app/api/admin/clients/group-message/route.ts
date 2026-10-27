import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import {
  GROUP_MESSAGE_CHUNK,
  GROUP_MESSAGE_MAX_LENGTH,
  sendGroupMessage
} from "@/lib/messaging/groupMessage";

export const runtime = "nodejs";

const groupMessageSchema = z.object({
  clientIds: z.array(z.string().trim().min(1).max(200)).min(1).max(GROUP_MESSAGE_CHUNK),
  text: z.string().trim().min(1).max(GROUP_MESSAGE_MAX_LENGTH),
  purpose: z.enum(["offer", "info"])
});

/** Sends the doctor's text to up to GROUP_MESSAGE_CHUNK clients; the page sends bigger groups in chunks. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const payload = groupMessageSchema.parse(await request.json());
    const results = await sendGroupMessage(payload);
    await recordAudit(request, {
      action: "message",
      target: "clients",
      details: `group ${payload.purpose}: ${results.length}`
    });
    return ok({ success: true, results });
  } catch (error) {
    return errorResponse(error);
  }
}

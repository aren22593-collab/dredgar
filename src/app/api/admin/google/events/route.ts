import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { deleteGooglePersonalEvent, updateGooglePersonalEvent } from "@/lib/google/personalEvents";
import { dateKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const time = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/);

const updateSchema = z
  .object({
    id: z.string().trim().min(1).max(1024),
    summary: z.string().trim().min(1).max(300),
    /** Left out: only the title changes. */
    when: z
      .object({
        date: dateKeySchema,
        allDay: z.boolean(),
        startTime: time.optional(),
        endTime: time.optional()
      })
      .optional()
  })
  .superRefine((value, context) => {
    const when = value.when;
    if (when && !when.allDay && (!when.startTime || !when.endTime || when.startTime >= when.endTime)) {
      context.addIssue({ code: "custom", message: "invalid_time_range", path: ["when", "endTime"] });
    }
  });

const deleteSchema = z.object({ id: z.string().trim().min(1).max(1024) });

/** Change one of the doctor's own Google Calendar events from the admin calendar (goes to Google too). */
export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin(request);
    const { id, summary, when } = updateSchema.parse(await request.json());
    await updateGooglePersonalEvent(
      id,
      summary,
      when ? { date: when.date, allDay: when.allDay, ...(when.allDay ? {} : { startTime: when.startTime, endTime: when.endTime }) } : undefined
    );
    await recordAudit(request, { action: "update", target: "calendar", details: "google event" });
    return ok({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Delete one of the doctor's own Google Calendar events (from Google too). */
export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin(request);
    const { id } = deleteSchema.parse(await request.json());
    await deleteGooglePersonalEvent(id);
    await recordAudit(request, { action: "delete", target: "calendar", details: "google event" });
    return ok({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}

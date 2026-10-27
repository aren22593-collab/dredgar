import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { createCalendarNote } from "@/lib/calendar/calendarNotes";
import { calendarNoteSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

/** A private note in the calendar (the notes come back with the calendar's schedule). */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const input = calendarNoteSchema.parse(await request.json());
    const note = await createCalendarNote(input);
    await recordAudit(request, { action: "create", target: "calendar", details: `note ${note.date}` });
    return ok({ success: true, note });
  } catch (error) {
    return errorResponse(error);
  }
}

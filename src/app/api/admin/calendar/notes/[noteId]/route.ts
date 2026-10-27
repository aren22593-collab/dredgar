import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { deleteCalendarNote, updateCalendarNote } from "@/lib/calendar/calendarNotes";
import { calendarNoteSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

type Params = { params: Promise<{ noteId: string }> };

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    await requireAdmin(request);
    const { noteId } = await params;
    const input = calendarNoteSchema.parse(await request.json());
    const note = await updateCalendarNote(noteId, input);
    await recordAudit(request, { action: "update", target: "calendar", details: `note ${note.date}` });
    return ok({ success: true, note });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await requireAdmin(request);
    const { noteId } = await params;
    await deleteCalendarNote(noteId);
    await recordAudit(request, { action: "delete", target: "calendar", details: "note" });
    return ok({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}

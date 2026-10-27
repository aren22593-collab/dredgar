import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/audit/auditLog";
import { errorResponse, ok } from "@/lib/api/responses";
import { applyDayPlan } from "@/lib/calendar/dayPlan";
import { dayPlanSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

/**
 * Day off / other hours for one date (hours: null = back to the weekly
 * schedule). While bookings that no longer fit are not in
 * confirmedBookingIds, nothing is saved and they are returned for the doctor
 * to confirm; then they are cancelled and the clients asked to rebook.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const input = dayPlanSchema.parse(await request.json());
    const result = await applyDayPlan(input);
    if (result.status === "saved") {
      await recordAudit(request, {
        action: "update",
        target: "calendar",
        details: `day ${input.date}: ${input.hours ? (input.hours.enabled ? `${input.hours.startTime}-${input.hours.endTime}` : "off") : "weekly"}; moved ${result.moved.length}`
      });
    }
    return ok({ success: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}

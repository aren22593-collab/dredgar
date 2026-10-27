import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { syncGoogleCalendarExclusive } from "@/lib/google/calendarSync";
import { getGoogleCalendarProvider } from "@/lib/google/googleCalendarProvider";
import { appRepository } from "@/lib/repositories/appRepository";
import { createRateLimiter, tooManyRequestsResponse } from "@/lib/security/rateLimit";

// A manual sync is a few Google requests; a few per minute is plenty.
const syncLimiter = createRateLimiter({ limit: 6, windowMs: 60 * 1000 });

/** Google Calendar sync state for the admin calendar. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await appRepository.getData();
    return ok({
      configured: getGoogleCalendarProvider(data.settings).configured,
      ...(data.schedulerState.googleSync ?? {})
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/** "Sync now" in the admin calendar. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const limit = syncLimiter.hit("admin");
    if (!limit.allowed) {
      return tooManyRequestsResponse(limit.retryAfterSeconds);
    }
    // While the scheduler is syncing, its result is the answer.
    const result = (await syncGoogleCalendarExclusive(new Date(), { waitForRunning: true })) ?? {
      status: "failed" as const,
      error: "Sync is already running"
    };
    const data = await appRepository.getData();
    return ok({ success: result.status !== "failed", result, ...(data.schedulerState.googleSync ?? {}) });
  } catch (error) {
    return errorResponse(error);
  }
}

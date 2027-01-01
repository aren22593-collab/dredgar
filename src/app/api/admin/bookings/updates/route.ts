import { type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { errorResponse, ok } from "@/lib/api/responses";
import { appRepository } from "@/lib/repositories/appRepository";

/** Requests waiting for an answer, and a version that changes with any booking. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const { bookings } = await appRepository.getData();
    const latest = bookings.reduce((max, item) => (item.updatedAt > max ? item.updatedAt : max), "");
    return ok({
      pending: bookings
        .filter((booking) => booking.status === "pending")
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
      version: `${bookings.length}:${latest}`
    });
  } catch (error) {
    return errorResponse(error);
  }
}

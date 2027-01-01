import type { Booking } from "@/types/domain";
import { appRepository } from "@/lib/repositories/appRepository";
import { getGoogleCalendarProvider } from "@/lib/google/googleCalendarProvider";
import { isClosedStatus } from "./bookingStatus";
import { sideEffectWarner } from "./sideEffects";

const warnSideEffect = sideEffectWarner("[calendarVisibility]");

/**
 * Deletes a booking's event in Google. A failure is only logged: the sync
 * deletes events of bookings that are out of the calendar on its next run.
 */
export async function deleteBookingGoogleEvent(booking: Booking | null) {
  if (!booking?.googleCalendarEventId) {
    return;
  }
  try {
    const { settings } = await appRepository.getData();
    await getGoogleCalendarProvider(settings).deleteCalendarEvent(booking.googleCalendarEventId);
  } catch (error) {
    warnSideEffect([], "Google Calendar event deletion failed", error);
  }
}

/**
 * Takes a finished booking out of the calendar (the app's and Google's), or
 * puts it back into the app's. The booking itself stays in Bookings and in
 * the client's card. An open booking must be cancelled instead: hidden, it
 * would block its time without anybody seeing why.
 */
export async function setBookingHidden(bookingId: string, hidden: boolean) {
  let updated!: Booking;
  await appRepository.updateData((data) => {
    const booking = data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      throw new Error("Booking not found");
    }
    if (!isClosedStatus(booking.status)) {
      throw new Error("Booking status transition not allowed");
    }
    updated = { ...booking, hiddenFromCalendar: hidden || undefined, updatedAt: new Date().toISOString() };
    return { ...data, bookings: data.bookings.map((item) => (item.id === bookingId ? updated : item)) };
  });
  if (hidden) {
    await deleteBookingGoogleEvent(updated);
  }
  return updated;
}

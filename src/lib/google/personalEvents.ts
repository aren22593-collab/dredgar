import { appRepository } from "@/lib/repositories/appRepository";
import type { GoogleCalendarEvent, TimeSlot } from "@/types/domain";
import { syncGoogleCalendarExclusive } from "./calendarSync";
import { getGoogleCalendarProvider, type PersonalEventPatch } from "./googleCalendarProvider";

/**
 * The doctor's own Google Calendar events (the ones mirrored into the admin
 * calendar) changed or deleted from the admin (Aren, Jan 2, 2027). Google is
 * changed first; the mirror is updated at once so the calendar shows it, and
 * a fresh sync then brings Google's own version.
 */

export const patchSlots = (patch: PersonalEventPatch): TimeSlot[] =>
  patch.allDay
    ? [{ date: patch.date, startTime: "00:00", endTime: "24:00" }]
    : [{ date: patch.date, startTime: patch.startTime ?? "00:00", endTime: patch.endTime ?? "24:00" }];

async function findEvent(eventId: string): Promise<GoogleCalendarEvent> {
  const event = (await appRepository.getData()).googleEvents?.find((item) => item.id === eventId);
  if (!event) {
    throw new Error("Google event not found");
  }
  return event;
}

/** Google refused or did not answer: one clear error for the admin (details in the log). */
async function googleCall(run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    console.warn("[personalEvents] Google call failed", error instanceof Error ? error.message : error);
    throw new Error("Google change failed");
  }
}

/** A sync that listed Google before the change would bring the old version back: run a fresh one. */
async function resync() {
  try {
    await syncGoogleCalendarExclusive(new Date(), { waitForRunning: true });
    await syncGoogleCalendarExclusive(new Date());
  } catch (error) {
    console.warn("[personalEvents] sync after change failed", error instanceof Error ? error.message : error);
  }
}

/** Title, day and time; or only the title (`when` left out, e.g. for an event over several days). */
export async function updateGooglePersonalEvent(eventId: string, summary: string, when?: Omit<PersonalEventPatch, "summary">) {
  await findEvent(eventId);
  const provider = getGoogleCalendarProvider((await appRepository.getData()).settings);
  const patch: PersonalEventPatch | undefined = when ? { summary, ...when } : undefined;
  if (provider.configured) {
    await googleCall(() =>
      patch ? provider.updatePersonalEvent!(eventId, patch) : provider.setEventTitle!(eventId, summary, false)
    );
  }
  await appRepository.updateData((data) => ({
    ...data,
    googleEvents: (data.googleEvents ?? []).map((event) =>
      event.id === eventId
        ? {
            ...event,
            summary,
            ...(patch ? { allDay: patch.allDay, slots: patchSlots(patch) } : {}),
            updated: new Date().toISOString()
          }
        : event
    )
  }));
  if (provider.configured) {
    await resync();
  }
}

export async function deleteGooglePersonalEvent(eventId: string) {
  await findEvent(eventId);
  const provider = getGoogleCalendarProvider((await appRepository.getData()).settings);
  if (provider.configured) {
    await googleCall(() => provider.deletePersonalEvent!(eventId));
  }
  await appRepository.updateData((data) => ({
    ...data,
    googleEvents: (data.googleEvents ?? []).filter((event) => event.id !== eventId)
  }));
  if (provider.configured) {
    await resync();
  }
}

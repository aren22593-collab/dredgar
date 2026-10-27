import { randomUUID } from "node:crypto";
import { appRepository } from "@/lib/repositories/appRepository";
import type { CalendarNote } from "@/types/domain";

/** The doctor's private calendar notes: admin only, never on the site or in messages. */

export const CALENDAR_NOTE_MAX_LENGTH = 1000;
export const NOTE_NOT_FOUND = "Note not found";

export type CalendarNoteInput = Pick<CalendarNote, "date" | "text"> &
  Partial<Pick<CalendarNote, "startTime" | "endTime">>;

const clean = (input: CalendarNoteInput) => ({
  date: input.date,
  text: input.text.trim(),
  // A note is either for the whole day or for a time range, never half of one.
  ...(input.startTime && input.endTime ? { startTime: input.startTime, endTime: input.endTime } : {})
});

export async function createCalendarNote(input: CalendarNoteInput): Promise<CalendarNote> {
  const now = new Date().toISOString();
  const note: CalendarNote = { id: `note_${randomUUID()}`, ...clean(input), createdAt: now, updatedAt: now };
  await appRepository.updateData((data) => ({ ...data, calendarNotes: [...data.calendarNotes, note] }));
  return note;
}

export async function updateCalendarNote(id: string, input: CalendarNoteInput): Promise<CalendarNote> {
  let updated: CalendarNote | undefined;
  await appRepository.updateData((data) => {
    const existing = data.calendarNotes.find((note) => note.id === id);
    if (!existing) {
      throw new Error(NOTE_NOT_FOUND);
    }
    // Rebuilt so that clearing the times really makes it a whole-day note.
    updated = { id, ...clean(input), createdAt: existing.createdAt, updatedAt: new Date().toISOString() };
    return { ...data, calendarNotes: data.calendarNotes.map((note) => (note.id === id ? updated! : note)) };
  });
  return updated!;
}

export async function deleteCalendarNote(id: string) {
  await appRepository.updateData((data) => {
    if (!data.calendarNotes.some((note) => note.id === id)) {
      throw new Error(NOTE_NOT_FOUND);
    }
    return { ...data, calendarNotes: data.calendarNotes.filter((note) => note.id !== id) };
  });
}

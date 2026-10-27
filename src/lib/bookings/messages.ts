import type { TimeSlot } from "@/types/domain";
import { formatMessageDate } from "@/lib/sms/templates";

/** The {{options}} of the "other times" message: one numbered time per line. */
export const formatRescheduleOptions = (slots: TimeSlot[]) =>
  slots
    .map(
      (slot, index) =>
        `${index + 1}. ${formatMessageDate(slot.date)} ${slot.startTime}-${slot.endTime}`
    )
    .join("\n");

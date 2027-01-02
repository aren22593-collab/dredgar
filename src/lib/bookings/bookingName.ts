import type { Booking } from "@/types/domain";

/** "Anna Armenovna Manukyan": first name, father's name (when given), last name. */
export const bookingFullName = (booking: Pick<Booking, "firstName" | "lastName" | "middleName">) =>
  [booking.firstName, booking.middleName, booking.lastName].map((part) => part?.trim()).filter(Boolean).join(" ");

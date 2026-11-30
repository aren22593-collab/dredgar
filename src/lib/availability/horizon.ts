/**
 * How far ahead clients may book on the site: at least two months, so a
 * client can look a month or two ahead in the booking calendar. The doctor
 * may set a longer window in Settings (up to MAX_BOOKING_HORIZON_DAYS).
 */
export const MIN_BOOKING_HORIZON_DAYS = 60;
export const MAX_BOOKING_HORIZON_DAYS = 120;

export const bookingHorizonDaysOf = (setting?: number | null) =>
  Math.min(MAX_BOOKING_HORIZON_DAYS, Math.max(MIN_BOOKING_HORIZON_DAYS, setting || MIN_BOOKING_HORIZON_DAYS));

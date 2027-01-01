import { describe, expect, it } from "vitest";
import type { Booking } from "@/types/domain";
import { isShownInCalendar } from "./bookingStatus";

const shown = (status: Booking["status"], hiddenFromCalendar?: boolean) =>
  isShownInCalendar({ status, hiddenFromCalendar });

describe("isShownInCalendar", () => {
  it("leaves out cancelled, no-show and deleted bookings", () => {
    expect(shown("cancelled")).toBe(false);
    expect(shown("no_show")).toBe(false);
    expect(shown("completed", true)).toBe(false);
  });
  it("shows the rest; an open booking can never be hidden", () => {
    expect(shown("completed")).toBe(true);
    expect(shown("pending")).toBe(true);
    expect(shown("confirmed", true)).toBe(true);
  });
});

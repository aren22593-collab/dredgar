import { describe, expect, it } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import type { AppData, Booking } from "@/types/domain";
import { buildMorningSummary } from "./doctorReports";

const booking = (id: string, startTime: string, patch: Partial<Booking>): Booking => ({
  id,
  firstName: `Client`,
  lastName: id,
  phone: `+3749100000${id.length}`,
  selectedServiceIds: [],
  servicesSnapshot: [],
  totalDurationMinutes: 30,
  totalPrice: 0,
  date: "2026-10-20",
  startTime,
  endTime: startTime,
  status: "confirmed",
  createdAt: "2026-10-10T08:00:00.000Z",
  updatedAt: "2026-10-10T08:00:00.000Z",
  ...patch
});

const data = (bookings: Booking[]): AppData => ({ ...createDefaultAppData(), bookings });

describe("morning summary for the doctor", () => {
  it("groups the day: confirmed, cancelled with the reason, no answer", () => {
    const text = buildMorningSummary(
      data([
        booking("A", "11:00", { attendance: { status: "confirmed", askedAt: "x" } }),
        booking("B", "12:00", {
          status: "cancelled",
          cancelledBy: "client",
          cancellationReason: "Заболела",
          attendance: { status: "declined", askedAt: "x" }
        }),
        booking("C", "10:00", { attendance: { status: "no_response", askedAt: "x" } }),
        booking("D", "16:00", {}),
        booking("E", "17:00", { status: "cancelled" }),
        booking("F", "09:00", { date: "2026-10-21", attendance: { status: "confirmed", askedAt: "x" } })
      ]),
      "2026-10-20"
    )!;

    expect(text).toContain("Записи на сегодня, 20.10.2026");
    expect(text).toContain("✅ Подтвердили, что придут (1):\n• 11:00 Client A");
    expect(text).toContain("❌ Отказались (1):\n• 12:00 Client B");
    expect(text).toContain("причина: «Заболела»");
    expect(text).toContain("❓ Не ответили на напоминание (1):\n• 10:00 Client C");
    expect(text).toContain("📌 Без напоминания (записаны поздно) (1):\n• 16:00 Client D");
    // Cancelled by the doctor and other days are not part of it.
    expect(text).not.toContain("Client E");
    expect(text).not.toContain("Client F");
    expect(text).toContain("Всего придут или могут прийти: 3");
  });

  it("stays silent on a day without bookings", () => {
    expect(buildMorningSummary(data([]), "2026-10-20")).toBeNull();
  });
});

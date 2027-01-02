import { describe, expect, it } from "vitest";
import type { Booking, Client } from "@/types/domain";

// Runs on the empty temp STORAGE_DIR from vitest.setup.ts.
describe("changing a booking's phone (a client typed hers wrong on the site)", () => {
  const stamp = "2027-01-02T13:36:34.000Z";
  const client = (id: string, phone: string, patch: Partial<Client> = {}): Client => ({
    id,
    fullName: "Hasmik Meliksetyan",
    phone,
    normalizedPhone: phone,
    status: "new",
    isVip: false,
    isBlacklisted: false,
    createdAt: stamp,
    updatedAt: stamp,
    ...patch
  });

  it("links the booking to the card with the right number and folds the wrong card into it", async () => {
    const { appRepository } = await import("@/lib/repositories/appRepository");
    const { changeBookingPhone } = await import("./changeBookingPhone");
    await appRepository.updateData((data) => ({
      ...data,
      clients: [
        client("old", "+37498020900", { preferredChannel: "sms", consents: [] }),
        client("wrong", "+347020900", {
          middleName: "Artur",
          language: "hy",
          marketingConsent: true,
          dataConsentAt: stamp,
          dataConsentVersion: "2026-10-18",
          consents: [{ kind: "data", granted: true, at: stamp, channel: "website", policyVersion: "2026-10-18" }]
        })
      ],
      bookings: [
        ...data.bookings,
        { id: "b1", clientId: "wrong", phone: "+347020900", firstName: "Hasmik", lastName: "Meliksetyan", date: "2027-01-08", startTime: "18:00", endTime: "18:30", status: "confirmed" } as unknown as Booking
      ]
    }));

    await expect(changeBookingPhone("b1", "347020900")).rejects.toThrow();
    const result = await changeBookingPhone("b1", "098 02 09 00");
    expect(result.booking.phone).toBe("+37498020900");
    expect(result.clientId).toBe("old");
    expect(result.mergedClientId).toBe("wrong");

    const data = await appRepository.getData();
    expect(data.clients.map((item) => item.id)).toEqual(["old"]);
    const merged = data.clients[0];
    expect(merged.phone).toBe("+37498020900");
    expect(merged.preferredChannel).toBe("sms");
    expect(merged.middleName).toBe("Artur");
    expect(merged.language).toBe("hy");
    expect(merged.marketingConsent).toBe(true);
    expect(merged.dataConsentAt).toBe(stamp);
    expect(merged.consents).toHaveLength(1);
  });
});

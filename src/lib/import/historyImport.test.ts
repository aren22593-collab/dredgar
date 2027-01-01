import { describe, expect, it } from "vitest";
import { createDefaultAppData } from "@/lib/data/defaultData";
import { isReminderDue } from "@/lib/scheduler/reminders";
import type { Client } from "@/types/domain";
import { preparationFromServiceName } from "./preparations";
import { applyHistoryImport, historyImportSchema } from "./historyImport";

const NOW = new Date("2027-01-01T10:00:00Z");
const known: Client = {
  id: "c1", fullName: "Anna P", firstName: "Anna", lastName: "P", phone: "+37491222333", normalizedPhone: "+37491222333",
  comment: "Own note", status: "active", isVip: false, isBlacklisted: false, createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z"
};
const base = () => ({ ...createDefaultAppData(), clients: [known], bookings: [], blockedTimes: [], clientProcedureRecords: [] });
const input = (reminders = false) =>
  historyImportSchema.parse({
    reminders,
    clients: [
      { fullName: "Other name", phone: "091222333", comment: "Old note", balance: 12000 },
      { fullName: "New Client", phone: "+37493111222", blacklisted: true }
    ],
    visits: [
      { id: "0.1", phone: "+37491222333", date: "2025-03-01", services: [{ name: "Botox", price: 70000 }, { name: "Lips", price: 1000 }], comment: "ok" },
      { id: "0.2", phone: "+37491222333", date: "2024-03-01", services: [{ name: "Botox" }] },
      { id: "0.9", phone: "+37400000000", date: "2024-03-01", services: [{ name: "Botox" }] }
    ],
    upcoming: [
      { id: "1.1", phone: "+37493111222", date: "2027-01-06", startTime: "15:00", endTime: "15:30", serviceIds: ["botox-face"], price: 65000 },
      { id: "1.2", phone: "+37493111222", date: "2027-01-06", startTime: "15:00", endTime: "15:30", serviceIds: ["nope"], price: 0 }
    ],
    blocked: [{ id: "2.1", date: "2027-01-05", startTime: "17:00", endTime: "18:00", reason: "Busy" }]
  });

describe("import from the previous program", () => {
  it("adds what is missing, keeps the app's own data, messages nobody", () => {
    const before = base();
    const { data, result } = applyHistoryImport(before, input(), NOW);
    expect(result).toMatchObject({ clientsAdded: 1, clientsFilled: 1, visitsAdded: 2, upcomingAdded: 1, blockedAdded: 1, failed: ["0.9", "1.2"] });
    const anna = data.clients.find((client) => client.id === "c1")!;
    expect(anna).toMatchObject({ fullName: "Anna P", comment: "Own note", balance: 12000, visitsCount: 2, lastVisitDate: "2025-03-01" });
    expect(data.clients[1]).toMatchObject({ fullName: "New Client", isBlacklisted: true, nextBookingDate: "2027-01-06" });
    expect(data.clientProcedureRecords).toHaveLength(3);
    expect(data.bookings[0]).toMatchObject({ status: "confirmed", totalPrice: 65000, totalDurationMinutes: 30 });
    expect(data.smsQueue).toEqual(before.smsQueue);
    expect(data.smsLogs).toEqual(before.smsLogs);
    expect(isReminderDue(data.bookings[0], new Date("2027-01-05T18:00:00Z"), data.settings)).toBe(false);
  });

  it("can leave the reminders to the app", () => {
    const { data } = applyHistoryImport(base(), input(true), NOW);
    expect(data.bookings[0].reminder).toBeUndefined();
  });

  it("shows imported past visits in the calendar without counting them again", () => {
    const first = applyHistoryImport(base(), input(), NOW).data;
    const calendar = historyImportSchema.parse({ calendar: [{ id: "0.1", startTime: "15:00", endTime: "16:00" }, { id: "nope", startTime: "15:00", endTime: "16:00" }] });
    const { data, result } = applyHistoryImport(first, calendar, NOW);
    expect(result).toMatchObject({ calendarAdded: 1, failed: ["nope"] });
    expect(data.bookings[0]).toMatchObject({ status: "completed", date: "2025-03-01", firstName: "Anna", totalPrice: 71000, startTime: "15:00" });
    expect(data.clients.find((client) => client.id === "c1")!.visitsCount).toBe(2);
    expect(data.clientProcedureRecords.find((record) => record.id === "bumpix_0.1_0")!.bookingId).toBe(data.bookings[0].id);
    expect(applyHistoryImport(data, calendar, NOW).result).toMatchObject({ calendarAdded: 0, alreadyThere: 1 });
  });

  it("fills the card tabs from the imported visits, once", () => {
    const source = input();
    source.visits[0].services[1].name = "STYLAGE (France) 0,5 ml";
    const first = applyHistoryImport(base(), source, NOW).data;
    const fill = historyImportSchema.parse({ fillCards: true, birthdays: [{ phone: "+37491222333", birthDate: "1980-01-20" }] });
    const { data, result } = applyHistoryImport(first, fill, NOW);
    expect(result).toMatchObject({ preparationsFilled: 1, notesAdded: 1, birthdaysAdded: 1 });
    expect(data.clientNotes[0]).toMatchObject({ clientId: "c1", text: "ok", date: "2025-03-01" });
    expect(data.clients[0].birthDate).toBe("1980-01-20");
    expect(applyHistoryImport(data, fill, NOW).result).toMatchObject({ preparationsFilled: 0, notesAdded: 0, birthdaysAdded: 0 });
    expect(preparationFromServiceName("STYLAGE (France) 0,5 ml")).toEqual({ preparationName: "Stylage", amount: "0.5", unit: "ml" });
    expect(preparationFromServiceName('SARDENYA (Կորեա)- 1մլ "x" 0,5ml - 30,000 amd')).toEqual({ preparationName: "Sardenya" });
    expect(preparationFromServiceName("Պլազմոլիֆտինգ")).toBeNull();
  });

  it("adds nothing twice", () => {
    const first = applyHistoryImport(base(), input(), NOW).data;
    const second = applyHistoryImport(first, input(), NOW);
    expect(second.result).toMatchObject({ clientsAdded: 0, clientsFilled: 0, visitsAdded: 0, upcomingAdded: 0, blockedAdded: 0, alreadyThere: 4 });
    expect(second.data).toEqual(first);
  });
});

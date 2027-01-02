import { describe, expect, it } from "vitest";
import { sameClientName } from "./createBookingRequest";

describe("sameClientName (a website booking on a known phone)", () => {
  it("is the same name whatever the case, spaces or order", () => {
    expect(sameClientName({ fullName: "Անահիտ Ավետիսյան", firstName: "Անահիտ", lastName: "Ավետիսյան" }, " անահիտ ", "ԱՎԵՏԻՍՅԱՆ")).toBe(true);
    expect(sameClientName({ fullName: "Ավետիսյան Անահիտ" }, "Անահիտ", "Ավետիսյան")).toBe(true);
  });
  it("is another name for another first name", () => {
    expect(sameClientName({ fullName: "Անահիտ Ավետիսյան", firstName: "Անահիտ", lastName: "Ավետիսյան" }, "Մարիամ", "Ավետիսյան")).toBe(false);
  });
});

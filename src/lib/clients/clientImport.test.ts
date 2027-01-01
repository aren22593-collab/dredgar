import { describe, expect, it } from "vitest";
import { buildClientDraft } from "./clientImport";

describe("client import: birth date", () => {
  const birthDate = (value: string) => buildClientDraft({ fullName: "A", phone: "091222333", birthDate: value }).client?.birthDate;
  it("keeps one date form", () => {
    expect(birthDate("27.09.2006")).toBe("2006-09-27");
    expect(birthDate("6/5/1987")).toBe("1987-05-06");
    expect(birthDate("1987-05-06")).toBe("1987-05-06");
    expect(birthDate("")).toBeUndefined();
  });
});

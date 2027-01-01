import { describe, expect, it } from "vitest";
import { procedureRecordSchema } from "./clientSchemas";
import { debtsByClient, remainingDebt, totalDebt } from "./clientDebts";

describe("debts of visits", () => {
  it("price 70 000, paid 40 000: 30 000 is owed; paying more leaves no negative debt", () => {
    expect(remainingDebt(70000, 40000)).toBe(30000);
    expect(remainingDebt(10000, 15000)).toBe(0);
  });
  it("sums per client and leaves out those who owe nothing", () => {
    const records = [
      { clientId: "a", debt: 30000 },
      { clientId: "a", debt: 5000 },
      { clientId: "b", debt: 0 },
      { clientId: "c" }
    ];
    expect(debtsByClient(records)).toEqual({ a: 35000 });
    expect(totalDebt(records)).toBe(35000);
  });
  it("the form's text becomes a number, empty stays empty, below zero is refused", () => {
    const visit = { date: "2027-01-02", serviceName: "Botox" };
    expect(procedureRecordSchema.parse({ ...visit, paid: "40000", debt: "30000" })).toMatchObject({ paid: 40000, debt: 30000 });
    expect(procedureRecordSchema.parse({ ...visit, paid: "", debt: "-5" })).toMatchObject({ paid: undefined, debt: 0 });
  });
});

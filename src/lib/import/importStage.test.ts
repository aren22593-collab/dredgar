import { describe, expect, it } from "vitest";
import { openStage, putStage, takeStage } from "./importStage";

describe("one-time import ticket", () => {
  it("takes data once, only with the ticket, and gives it back once", () => {
    expect(putStage("x", "{}", 0)).toBe(false);
    const ticket = openStage(0);
    expect(putStage("f".repeat(64), "{}", 1)).toBe(false);
    expect(takeStage(1)).toBeNull();
    expect(putStage(ticket, '{"a":1}', 1)).toBe(true);
    expect(putStage(ticket, '{"a":2}', 1)).toBe(false);
    expect(takeStage(2)).toBe('{"a":1}');
    expect(takeStage(2)).toBeNull();
  });
  it("expires", () => {
    const ticket = openStage(0);
    expect(putStage(ticket, "{}", 10 * 60 * 1000)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { checkLoginAllowed, clearLoginFailures, recordLoginFailure } from "./loginRateLimit";

describe("admin login limits", () => {
  it("locks one address after 5 failures, and everyone after 30 failures from many addresses", () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      recordLoginFailure("10.0.0.1");
    }
    expect(checkLoginAllowed("10.0.0.1").allowed).toBe(false);
    expect(checkLoginAllowed("10.0.0.2").allowed).toBe(true);

    // A faked X-Forwarded-For gives a new "address" each time: the total still counts.
    for (let attempt = 0; attempt < 25; attempt += 1) {
      recordLoginFailure(`fake-${attempt}`);
    }
    expect(checkLoginAllowed("10.0.0.3").allowed).toBe(false);

    // A successful login clears only its own address.
    clearLoginFailures("10.0.0.1");
    expect(checkLoginAllowed("10.0.0.1").allowed).toBe(false);
  });
});

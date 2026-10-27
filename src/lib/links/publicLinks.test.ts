import { afterEach, describe, expect, it, vi } from "vitest";
import { bookingUrl, googleMapsUrl, publicSiteUrl } from "@/lib/links/publicLinks";

afterEach(() => vi.unstubAllEnvs());

describe("public links", () => {
  it("builds a Google Maps search link with the address encoded", () => {
    expect(googleMapsUrl(" Երևան, Կոմիտաս 1 ")).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Երևան, Կոմիտաս 1")}`
    );
    expect(googleMapsUrl("A & B")).toContain("query=A%20%26%20B");
  });

  it("builds the booking link from PUBLIC_SITE_URL and is empty without it", () => {
    vi.stubEnv("PUBLIC_SITE_URL", "");
    expect(bookingUrl()).toBe("");
    vi.stubEnv("PUBLIC_SITE_URL", "not a url");
    expect(publicSiteUrl()).toBe("");
    vi.stubEnv("PUBLIC_SITE_URL", "https://dredgar.am/");
    expect(bookingUrl()).toBe("https://dredgar.am/#booking");
  });
});

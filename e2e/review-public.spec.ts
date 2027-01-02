import { expect, test, type Page } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, showCalendarDay, snap, startBooking, trackPageErrors, type Lang } from "./helpers";
import { clinicDate, nextWeekday } from "./seed.mjs";

const service = "consultation-primary";
const MAPS = "https://www.google.com/maps/search/?api=1&query=";

/** Weekdays 1..6 days ahead not used by the other spec files (offset 2/3); Saturday opens at 11:00, so it is skipped. */
function freeDays() {
  const now = new Date();
  const taken = new Set([nextWeekday(now, 2), nextWeekday(now, 3)]);
  const out: string[] = [];
  for (let offset = 1; offset <= 6; offset += 1) {
    const date = clinicDate(now, offset);
    const wd = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (wd !== 0 && wd !== 6 && !taken.has(date)) out.push(date);
  }
  return out;
}

async function noOverflow(page: Page, label: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, `${label}: scrollWidth ${sw} > innerWidth ${iw}`).toBeLessThanOrEqual(iw);
}

test.describe("review: address links", () => {
  for (const lang of ["hy", "ru", "en"] as Lang[]) {
    test(`maps links on landing, footer and privacy (${lang})`, async ({ page, context }) => {
      await presetLanguage(context, lang);
      const errors = trackPageErrors(page);
      const site = await (await page.request.get("/api/site-data")).json();
      const address: string = site.settings.clinic.address[lang];
      const expected = MAPS + encodeURIComponent(address.trim());

      // The home page is only the first screen (the hero's address); the footer is on the other pages.
      await page.goto("/");
      await expect(page.getByTestId("clinic-address-link")).toHaveCount(1);
      await page.goto("/about");
      const links = page.getByTestId("clinic-address-link");
      expect(await links.count()).toBeGreaterThanOrEqual(1);
      for (const link of await links.all()) {
        await expect(link).toHaveAttribute("href", expected);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", /noopener/);
        await expect(link).toContainText(address);
      }
      await expect(page.locator("footer").getByTestId("clinic-address-link")).toHaveCount(1);

      await page.goto("/privacy");
      const privacyLinks = page.getByTestId("privacy-policy").getByTestId("clinic-address-link");
      // The policy text loads after the page: wait for it before counting.
      await expect(privacyLinks.first(), "privacy policy body has an address link").toBeAttached();
      await expect(privacyLinks.first()).toHaveAttribute("href", expected);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("review: client booking", () => {
  test("desktop booking in English", async ({ page, context }) => {
    await presetLanguage(context, "en");
    const errors = trackPageErrors(page);
    const date = freeDays()[0];
    await startBooking(page, [service], date);
    await page.getByTestId("booking-slot-10:00").click();
    await goToDetails(page);
    await page.getByTestId("booking-first-name").fill("Review");
    await page.getByTestId("booking-last-name").fill("Desktop");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    await page.getByTestId("booking-phone").fill("077 555 101");
    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toBeVisible();
    await snap(page, "review-booking-desktop-en");
    // The slot is gone for the next client.
    const av = await (await page.request.post("/api/availability", { data: { selectedServiceIds: [service], dateFrom: date, daysAhead: 1 } })).json();
    expect((av.slots as Array<{ date: string; startTime: string }>).some((s) => s.date === date && s.startTime === "10:00")).toBe(false);
    expect(errors).toEqual([]);
  });

  test("mobile 390x844 booking in Armenian, no horizontal overflow", async ({ page, context }) => {
    await presetLanguage(context, "hy");
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackPageErrors(page);
    const date = freeDays()[0];
    await page.goto("/");
    await noOverflow(page, "landing mobile");
    await page.goto("/book");
    await noOverflow(page, "booking day step mobile");
    await snap(page, "review-booking-page-mobile-hy");
    await startBooking(page, [service], date);
    await noOverflow(page, "booking times step mobile");
    await snap(page, "review-booking-times-mobile-hy");
    await page.getByTestId("booking-slot-10:30").click();
    await goToDetails(page);
    await page.getByTestId("booking-first-name").fill("Review");
    await page.getByTestId("booking-last-name").fill("Mobile");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    await page.getByTestId("booking-phone").fill("077 555 102");
    await page.getByTestId("booking-consent").check();
    await noOverflow(page, "landing mobile filled");
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toBeVisible();
    await noOverflow(page, "landing mobile success");
    await snap(page, "review-booking-mobile-hy");
    await page.goto("/privacy");
    await noOverflow(page, "privacy mobile");
    expect(errors).toEqual([]);
  });

  test("a day off and other hours set by the doctor show on the public form", async ({ page, context }) => {
    await presetLanguage(context, "en");
    const errors = trackPageErrors(page);
    const [, offDay, shortDay] = freeDays();
    expect(offDay && shortDay).toBeTruthy();
    await loginAsAdmin(page);
    const post = (body: unknown) =>
      page.evaluate(async (payload) => {
        const r = await fetch("/api/admin/calendar/day-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        return { status: r.status, body: await r.json() };
      }, body);

    const off = await post({ date: offDay, hours: { enabled: false, startTime: "10:00", endTime: "19:00", breaks: [], reason: "Review secret off" } });
    expect(off.status).toBe(200);
    expect(off.body.status).toBe("saved");
    const short = await post({ date: shortDay, hours: { enabled: true, startTime: "11:00", endTime: "12:00", breaks: [] } });
    expect(short.status).toBe(200);
    expect(short.body.status).toBe("saved");

    const fresh = await context.browser()!.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Yerevan" });
    await fresh.addInitScript(() => window.localStorage.setItem("dr_edgar_site_language", "en"));
    const client = await fresh.newPage();
    const clientErrors = trackPageErrors(client);
    await client.goto("/book");
    const offButton = await showCalendarDay(client, offDay);
    await expect(offButton).toBeDisabled();
    await expect(offButton).toHaveAttribute("data-status", "off");
    const shortButton = await showCalendarDay(client, shortDay);
    await expect(shortButton).toBeEnabled();
    await shortButton.click();
    await client.getByTestId("book-next").click();
    await client.getByTestId(`service-toggle-${service}`).click();
    await client.getByTestId("book-next").click();
    await expect(client.getByTestId("booking-slot-11:00")).toBeVisible();
    await expect(client.getByTestId("booking-slot-10:00")).toHaveCount(0);
    await expect(client.getByTestId("booking-slot-12:00")).toHaveCount(0);
    await snap(client, "review-public-dayplan-mobile-en");

    // A 90-minute treatment does not fit that short day: the nearest free times are offered instead.
    await client.getByTestId("book-back").click();
    await client.getByTestId(`service-toggle-${service}`).click();
    await client.getByTestId("service-toggle-ultraformer-face").click();
    await client.getByTestId("book-next").click();
    await expect(client.getByTestId("booking-day-busy")).toBeVisible();
    const nearestTime = client.getByTestId("booking-suggestion-0");
    await expect(nearestTime).toBeVisible();
    expect(await nearestTime.getAttribute("data-date")).not.toBe(shortDay);
    await snap(client, "review-public-nearest-times-mobile-en");
    const html = await client.content();
    expect(html).not.toContain("Review secret off");

    // The server agrees.
    const av = await (await client.request.post("/api/availability", { data: { selectedServiceIds: [service], dateFrom: offDay, daysAhead: 1 } })).json();
    expect((av.slots as Array<{ date: string }>).filter((s) => s.date === offDay)).toHaveLength(0);
    const refused = await client.request.post("/api/booking", {
      data: { firstName: "X", lastName: "Y", phone: "+37455000777", selectedServiceIds: [service], selectedSlot: { date: offDay, startTime: "12:00", endTime: "12:30" }, comment: "", dataConsent: true }
    });
    expect(refused.status()).toBeGreaterThanOrEqual(400);
    const outside = await client.request.post("/api/booking", {
      data: { firstName: "X", lastName: "Y", phone: "+37455000778", selectedServiceIds: [service], selectedSlot: { date: shortDay, startTime: "15:00", endTime: "15:30" }, comment: "", dataConsent: true }
    });
    expect(outside.status()).toBeGreaterThanOrEqual(400);
    expect(clientErrors).toEqual([]);
    await fresh.close();

    // Reset both to the weekly schedule.
    expect((await post({ date: offDay, hours: null })).body.status).toBe("saved");
    expect((await post({ date: shortDay, hours: null })).body.status).toBe("saved");
    expect(errors).toEqual([]);
  });
});

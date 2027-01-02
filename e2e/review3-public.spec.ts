import { expect, test, type Page } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, snap, startBooking, trackPageErrors, type Lang } from "./helpers";

/**
 * Review 3: the client's side in Armenian (default) at phone width 390 px,
 * plus the clinic address -> Google Maps links wherever the address shows.
 */

const MAPS = "https://www.google.com/maps/search/?api=1&query=";
const service = "consultation-primary";

async function noOverflow(page: Page, label: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, `${label}: scrollWidth ${sw} > innerWidth ${iw}`).toBeLessThanOrEqual(iw);
}

const adminPost = (page: Page, url: string, body: unknown) =>
  page.evaluate(
    async ({ url, body }) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    { url, body }
  );

/** Picks the first of the nearest free times offered after the treatment; returns it. */
async function pickSlot(page: Page) {
  // No day chosen: the nearest free times are offered right after the treatment.
  await startBooking(page, [service]);
  const slot = page.getByTestId("booking-suggestion-0");
  const date = (await slot.getAttribute("data-date")) ?? "";
  const time = (await slot.getAttribute("data-time")) ?? "";
  await slot.click();
  await goToDetails(page);
  return { date, time };
}

test.describe("review3: address links everywhere (390 px, hy default)", () => {
  test("hero, footer, privacy and the admin settings preview open Google Maps", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const site = await (await page.request.get("/api/site-data")).json();
    const addresses = site.settings.clinic.address as Record<Lang, string>;
    const href = (lang: Lang) => MAPS + encodeURIComponent(addresses[lang].trim());

    // No language preset: Armenian is the default.
    await page.goto("/");
    const heroLink = page.getByTestId("clinic-address-link");
    await expect(heroLink).toHaveCount(1);
    await expect(heroLink).toHaveAttribute("href", href("hy"));
    // The hero shows the address on a phone too, under the doctor's sentence; a tap opens the map.
    await expect(heroLink).toBeVisible();
    await expect(page.getByTestId("hero-bio")).toHaveText("Ձեր գեղեցկության ճանապարհը սկսվում է այստեղ");
    await noOverflow(page, "landing hy 390");
    await page.goto("/about");
    const footerLink = page.locator("footer").getByTestId("clinic-address-link");
    await expect(footerLink).toHaveAttribute("href", href("hy"));
    await expect(footerLink).toHaveAttribute("target", "_blank");
    await expect(footerLink).toBeVisible();
    await page.goto("/privacy");
    await expect(page.getByTestId("privacy-policy").getByTestId("clinic-address-link").first()).toHaveAttribute("href", href("hy"));
    await noOverflow(page, "privacy hy 390");

    // Admin settings: a "check on the map" link next to each address.
    await loginAsAdmin(page);
    await page.goto("/admin/settings");
    for (const lang of ["hy", "ru", "en"] as Lang[]) {
      await expect(page.locator(`a[href="${href(lang)}"]`).first()).toBeVisible();
    }
    // Any other link to Google Maps in the admin uses the same format.
    const others = await page.locator("a[href*='google.com/maps'], a[href*='maps.google'], a[href*='goo.gl/maps']").evaluateAll((a) => (a as HTMLAnchorElement[]).map((x) => x.href));
    for (const other of others) expect(other.startsWith(MAPS)).toBe(true);
    await noOverflow(page, "admin settings hy 390");
    await snap(page, "review3-settings-maps-mobile-hy");
    expect(errors).toEqual([]);
  });
});

test.describe("review3: client booking at 390 px (Armenian)", () => {
  // Its own client address: earlier spec files already used most of the per-IP booking limit (10 per 10 min) of localhost.
  test.use({ extraHTTPHeaders: { "X-Forwarded-For": "198.51.100.33" } });

  test("book with Telegram; an archived client returns on a new booking; no errors, no overflow", async ({ page, context, browser }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackPageErrors(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "hy");
    const first = await pickSlot(page);
    await page.getByTestId("booking-first-name").fill("Սիրանուշ");
    await page.getByTestId("booking-last-name").fill("Ռևյուվա");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    // A wrong phone is not accepted.
    await page.getByTestId("booking-phone").fill("12");
    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toHaveCount(0);
    await page.getByTestId("booking-phone").fill("094 333 020");
    await page.getByTestId("booking-channel-telegram").click();
    await expect(page.getByTestId("booking-channel-telegram")).toHaveAttribute("aria-checked", "true");
    await noOverflow(page, "booking form filled 390");
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toBeVisible();
    // The clients' bot link is never on the page (bot name set in e2e/server.mjs): it goes to the phone by SMS.
    await expect(page.getByTestId("booking-telegram-link-sms")).toBeVisible();
    await expect(page.locator('a[href^="https://t.me/"]')).toHaveCount(0);
    await noOverflow(page, "booking success 390");
    await snap(page, "review3-booking-success-mobile-hy");
    expect(errors).toEqual([]);

    // The doctor sees it (pending, online), then archives the client.
    const admin = await browser.newContext({ timezoneId: "Asia/Yerevan" });
    await presetLanguage(admin, "hy");
    const adminPage = await admin.newPage();
    await loginAsAdmin(adminPage);
    const bookings = (await (await adminPage.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; clientId: string; phone: string; date: string; startTime: string; status: string }>;
    const mine = bookings.find((b) => b.phone === "+37494333020");
    expect(mine).toMatchObject({ date: first.date, startTime: first.time, status: "pending" });
    await adminPage.goto("/admin/clients");
    await adminPage.getByTestId("clients-tab-online").click();
    await expect(adminPage.getByTestId(`client-origin-${mine!.clientId}`).first()).toContainText("Կայք");
    expect((await adminPost(adminPage, "/api/admin/clients/bulk", { action: "archive", clientIds: [mine!.clientId] })).body.changed).toBe(1);

    // A new booking from the same phone brings the client back from the archive.
    await page.goto("/");
    await pickSlot(page);
    await page.getByTestId("booking-first-name").fill("Սիրանուշ");
    await page.getByTestId("booking-last-name").fill("Ռևյուվա");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    await page.getByTestId("booking-phone").fill("+374 94 333 020");
    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toBeVisible();
    const clients = (await (await adminPage.request.get("/api/admin/clients")).json()).clients as Array<{ id: string; normalizedPhone: string; archivedAt?: string }>;
    const same = clients.filter((c) => c.normalizedPhone === "+37494333020");
    expect(same).toHaveLength(1);
    expect(same[0].archivedAt).toBeFalsy();
    await admin.close();
    void context;
    expect(errors).toEqual([]);
  });

  test("landing and booking page in all three languages at 390 px: no overflow", async ({ page, context }) => {
    for (const lang of ["hy", "ru", "en"] as Lang[]) {
      await presetLanguage(context, lang);
      await page.setViewportSize({ width: 390, height: 844 });
      const errors = trackPageErrors(page);
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await noOverflow(page, `landing ${lang} 390`);
      await expect(page.getByTestId("hero-book")).toBeVisible();
      await snap(page, `review3-landing-mobile-${lang}`);
      await page.goto("/book");
      await noOverflow(page, `booking day step ${lang} 390`);
      await page.getByTestId("book-skip-day").click();
      await expect(page.getByTestId(`service-toggle-${service}`)).toBeVisible();
      await noOverflow(page, `booking services ${lang} 390`);
      expect(errors).toEqual([]);
    }
  });
});

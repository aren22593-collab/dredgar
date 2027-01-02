import { expect, test, type Page } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, snap, startBooking, trackPageErrors } from "./helpers";

/**
 * Review 4 (client side, 390 px): a booking on the site with a phone the
 * clinic already knows keeps the doctor's card, never shows a Telegram link
 * on the page, and says the link went to that phone by SMS.
 */

const service = "consultation-primary";
const KNOWN_PHONE = "+37494444001";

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

type Client = { id: string; fullName: string; comment?: string; preferredChannel?: string; marketingConsent?: boolean; telegramChatId?: string; normalizedPhone: string };

test.describe("review4: known phone booking at 390 px", () => {
  test.use({ extraHTTPHeaders: { "X-Forwarded-For": "198.51.100.44" } });

  test("the card keeps name, comment, channel and offers refusal; the page says the Telegram link went by SMS", async ({ page, browser }) => {
    // The doctor already has this client: WhatsApp, refused offers, a private comment.
    const admin = await browser.newContext({ timezoneId: "Asia/Yerevan" });
    await presetLanguage(admin, "hy");
    const adminPage = await admin.newPage();
    await loginAsAdmin(adminPage);
    const created = await adminPost(adminPage, "/api/admin/clients", {
      fullName: "Կարինե Հինբժշկային",
      phone: KNOWN_PHONE,
      comment: "Review4 doctor comment",
      preferredChannel: "whatsapp",
      marketingConsent: false
    });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const before = created.body.client as Client;

    // Someone else types that phone on the site, in English, at phone width.
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await presetLanguage(page.context(), "en");
    await page.goto("/");
    await pickSlot(page);
    await page.getByTestId("booking-first-name").fill("Intruder");
    await page.getByTestId("booking-last-name").fill("Renamed");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    await page.getByTestId("booking-phone").fill("094 444 001");
    await page.getByTestId("booking-channel-telegram").click();
    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-marketing-consent").check();
    const comment = page.locator("textarea").first();
    if (await comment.isVisible()) await comment.fill("Typed by the visitor");
    const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/booking") && r.request().method() === "POST");
    await page.getByTestId("booking-submit").click();
    const response = await responsePromise;
    expect(response.status()).toBe(201);
    const raw = await response.text();
    expect(raw, "booking response must not carry a Telegram link").not.toContain("t.me/");
    await expect(page.getByTestId("booking-success")).toBeVisible();
    await expect(page.getByTestId("booking-telegram-link-sms")).toBeVisible();
    await expect(page.getByTestId("booking-telegram-link-sms")).toContainText("SMS");
    await expect(page.locator("a[href*='t.me/']")).toHaveCount(0);
    await noOverflow(page, "known phone success 390");
    await snap(page, "review4-known-phone-success-mobile-en");
    expect(errors).toEqual([]);

    // The doctor's card is unchanged; the booking keeps what was typed.
    const clients = (await (await adminPage.request.get("/api/admin/clients")).json()).clients as Client[];
    const same = clients.filter((c) => c.normalizedPhone === KNOWN_PHONE);
    expect(same).toHaveLength(1);
    expect(same[0].id).toBe(before.id);
    expect(same[0].fullName).toBe("Կարինե Հինբժշկային");
    expect(same[0].comment).toBe("Review4 doctor comment");
    expect(same[0].preferredChannel).toBe("whatsapp");
    expect(same[0].marketingConsent).not.toBe(true);
    expect(same[0].telegramChatId).toBeFalsy();
    const bookings = (await (await adminPage.request.get("/api/admin/bookings")).json()).bookings as Array<{ phone: string; firstName: string; lastName: string; clientId?: string; preferredChannel?: string }>;
    const mine = bookings.filter((b) => b.phone === KNOWN_PHONE);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ firstName: "Intruder", lastName: "Renamed", clientId: before.id });
    expect(mine[0].preferredChannel).not.toBe("telegram");

    // The link went to that phone by SMS (mock provider: queue or log).
    const sms = (await (await adminPage.request.get("/api/admin/sms")).json()) as {
      queue: Array<{ clientId?: string; phone?: string; message: string }>;
      logs: Array<{ clientId?: string; phone?: string; message?: string }>;
    };
    const linkSms = [...sms.queue, ...sms.logs].filter((m) => m.clientId === before.id && (m.message ?? "").includes("t.me/edgar_e2e_bot"));
    expect(linkSms.length, "a Telegram link SMS to the known phone").toBeGreaterThanOrEqual(1);
    await admin.close();
  });
});

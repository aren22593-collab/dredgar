import { expect, test } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, snap, startBooking, trackPageErrors } from "./helpers";
import { nextWeekday } from "./seed.mjs";

/** A website request must reach the doctor's open screen by itself and wait there for an answer. */
test("a booking from the site appears in the open admin without reloading, and is confirmed there", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  await presetLanguage(context, "ru");
  const errors = trackPageErrors(page);
  const date = nextWeekday(new Date(), 18);
  await loginAsAdmin(page);
  // The doctor's calendar stays open on that week.
  await page.goto("/admin/calendar");
  await page.getByTestId("calendar-view-week").click();
  const column = page.getByTestId(`calendar-column-${date}`);
  await expect(page.getByTestId("calendar-week-grid")).toBeVisible();
  for (let step = 0; step < 5 && !(await column.isVisible()); step += 1) {
    await page.getByRole("button", { name: "Вперёд" }).click();
    await column.waitFor({ state: "visible", timeout: 2000 }).catch(() => undefined);
  }
  await expect(column).toBeVisible();

  const clientContext = await browser.newContext({ timezoneId: "Asia/Yerevan" });
  await presetLanguage(clientContext, "ru");
  const client = await clientContext.newPage();
  await startBooking(client, ["consultation-primary"], date);
  await client.getByTestId("booking-slot-17:30").click();
  await goToDetails(client);
  await client.getByTestId("booking-first-name").fill("Нарине");
  await client.getByTestId("booking-last-name").fill("Ожидающая");
  await client.getByTestId("booking-middle-name").fill("Արմենի");
  await client.getByTestId("booking-phone").fill("094 555 771");
  await client.getByTestId("booking-consent").check();
  await client.getByTestId("booking-submit").click();
  await expect(client.getByTestId("booking-success")).toBeVisible();
  await clientContext.close();

  // Nothing is touched on the doctor's page: it shows up within one check.
  const request = page.locator('[data-testid^="pending-request-"]').filter({ hasText: "Ожидающая" });
  await expect(request).toBeVisible({ timeout: 30_000 });
  await expect(request).toContainText("17:30");
  const id = (await request.getAttribute("data-testid"))!.replace("pending-request-", "");
  await expect(page.getByTestId(`calendar-booking-${id}`)).toBeVisible();
  await expect(page.getByTestId("nav-pending-count")).toBeVisible();
  await snap(page, "pending-request-calendar-ru");

  // On a phone: under the search of the bookings page, above the week.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/bookings");
  await expect(request).toBeVisible();
  await expect(page.getByTestId("pending-requests")).toHaveCount(1);
  await expect(page.getByTestId("bookings-list-week")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await snap(page, "pending-request-phone-ru");

  await request.getByTestId("pending-confirm").click();
  await expect(request).toHaveCount(0);
  await page.getByPlaceholder("Искать по имени или телефону").fill("ожидающая");
  await expect(page.getByTestId(`booking-card-${id}`)).toContainText("Подтверждено");

  // The confirmed week list is leafed week by week up to the booking's week, and back.
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin/bookings");
    const list = page.getByTestId("bookings-list-week");
    const range = page.getByTestId("bookings-week-range");
    const previous = page.getByTestId("bookings-week-previous");
    await expect(previous).toBeDisabled();
    await expect(page.getByTestId("bookings-week-current")).toHaveCount(0);
    const thisWeek = await range.innerText();
    const shown = list.locator(`[data-testid="booking-${width < 1024 ? "card" : "row"}-${id}"]`);
    await expect(list).toContainText("(");
    let steps = 0;
    while (steps < 5 && (await shown.count()) === 0) {
      await page.getByTestId("bookings-week-next").click();
      steps += 1;
    }
    expect(steps).toBeGreaterThan(1);
    await expect(shown).toContainText("17:30");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await previous.click();
    await expect(shown).toHaveCount(0);
    await page.getByTestId("bookings-week-current").click();
    await expect(range).toHaveText(thisWeek);
  }

  // The confirmation message has the price after the client's discount and the map link.
  const sms = await (await page.request.get("/api/admin/sms")).json();
  const messages = [...(sms.queue ?? []), ...(sms.logs ?? [])] as Array<{ bookingId?: string; type: string; message: string }>;
  const confirmation = messages.find((item) => item.bookingId === id && item.type === "booking_confirmation");
  expect(confirmation?.message).toMatch(/Стоимость: [\d ]+ драм\.\nАдрес: https:\/\/dredgar\.am\/map\n/);
  const map = await page.request.get("/map", { maxRedirects: 0 });
  expect(map.status()).toBe(302);
  expect(map.headers().location).toContain("google.com/maps?cid=");
  expect(errors).toEqual([]);
});

import { expect, test } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, startBooking, trackPageErrors } from "./helpers";
import { nextWeekday, SEED } from "./seed.mjs";

// Father's name on the site form; a known phone with another name is flagged for the doctor.
test("father's name is required, and a known phone with another name asks the doctor", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  await presetLanguage(context, "hy");
  const errors = trackPageErrors(page);
  const date = nextWeekday(new Date(), 19);

  const clientContext = await browser.newContext({ timezoneId: "Asia/Yerevan", viewport: { width: 390, height: 844 } });
  await presetLanguage(clientContext, "hy");
  const client = await clientContext.newPage();
  await startBooking(client, ["consultation-primary"], date);
  await client.getByTestId("booking-slot-16:00").click();
  await goToDetails(client);
  await client.getByTestId("booking-first-name").fill("Մարիամ");
  await client.getByTestId("booking-last-name").fill("Խաչատրյան");
  // Aram's phone: his mother books for her daughter.
  await client.getByTestId("booking-phone").fill(SEED.clients.aram.phone);
  await client.getByTestId("booking-consent").check();
  // Without the father's name the form does not go.
  await expect(client.getByTestId("booking-middle-name")).toHaveAttribute("required", "");
  await client.getByTestId("booking-middle-name").fill("Արամի");
  await client.getByTestId("booking-middle-name").scrollIntoViewIfNeeded();
  await client.screenshot({ path: "test-results/screenshots/name-form-phone.png" });
  await client.getByTestId("booking-submit").click();
  await expect(client.getByTestId("booking-success")).toBeVisible();
  await clientContext.close();

  await page.setViewportSize({ width: 1280, height: 900 });
  await loginAsAdmin(page);
  await page.goto("/admin/bookings");
  const request = page.locator('[data-testid^="pending-request-"]').filter({ hasText: "Մարիամ" });
  await expect(request).toBeVisible({ timeout: 30_000 });
  await expect(request).toContainText("Մարիամ Արամի Խաչատրյան");
  const notice = request.locator('[data-testid^="name-check-"]').first();
  await expect(notice).toContainText(SEED.clients.aram.fullName);
  await request.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/screenshots/name-check-computer.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await request.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/screenshots/name-check-phone.png" });

  await notice.getByTestId("name-check-other").click();
  await expect(request.locator('[data-testid^="name-check-"]')).toHaveCount(0);
  // Aram's card keeps his own name and gets no father's name from her.
  const clients = await page.evaluate(async () => (await fetch("/api/admin/clients")).json());
  const aram = (clients.clients ?? clients).find((item: { id: string }) => item.id === "client_e2e_aram");
  expect(aram.fullName).toBe("Արամ Խաչատրյան");
  expect(aram.middleName).toBeUndefined();
  expect(errors).toEqual([]);
});

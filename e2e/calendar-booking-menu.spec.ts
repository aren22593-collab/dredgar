import { expect, type Page, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { nextWeekday } from "./seed.mjs";

async function showWeekOf(page: Page, date: string) {
  await page.goto("/admin/calendar");
  const weekButton = page.getByTestId("calendar-view-week");
  await expect(async () => {
    await weekButton.click();
    await expect(weekButton).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  const header = page.getByTestId(`calendar-day-header-${date}`);
  for (let step = 0; step < 6 && !(await header.isVisible()); step += 1) {
    await page.getByRole("button", { name: "Հաջորդը" }).click();
    await header.waitFor({ state: "visible", timeout: 2000 }).catch(() => undefined);
  }
  await expect(header).toBeVisible();
}

/** Half a second on the block without moving. */
async function longPress(page: Page, testId: string) {
  const block = page.getByTestId(testId);
  await block.scrollIntoViewIfNeeded();
  const box = (await block.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(10, box.height / 2));
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

test.describe("calendar: long press on a visit = repeat / move / delete", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "hy");
  });

  for (const [name, width, height, hour] of [["Mac", 1440, 900, "12"], ["phone", 390, 844, "16"]] as const) {
    test(`on ${name}`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height });
      await loginAsAdmin(page);
      const date = nextWeekday(new Date(), name === "Mac" ? 18 : 19);
      const created = await (
        await page.request.post("/api/admin/bookings/manual", {
          data: { fullName: "Մենյու Թեստ", phone: name === "Mac" ? "+37494555001" : "+37494555002", selectedServiceIds: ["consultation-primary"], date, startTime: `${hour}:00`, endTime: `${hour}:30`, status: "confirmed" }
        })
      ).json();
      const id = created.booking.id as string;
      await showWeekOf(page, date);

      // A short tap still opens the details; a long press opens the menu instead.
      await longPress(page, `calendar-booking-${id}`);
      const menu = page.getByTestId("booking-menu");
      await expect(menu).toBeVisible();
      await expect(menu).toContainText("Մենյու Թեստ");
      const box = (await menu.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await page.getByTestId("booking-menu-cancel").click();
      await expect(menu).toHaveCount(0);

      // Move: same length, new time.
      await longPress(page, `calendar-booking-${id}`);
      await page.getByTestId("booking-menu-move").click();
      await page.getByTestId("booking-menu-move-time").fill(`${hour}:30`);
      await page.getByTestId("booking-menu-move-save").click();
      await expect(menu).toHaveCount(0);
      await expect(page.getByTestId(`calendar-booking-${id}`)).toContainText(`${hour}:30`);

      // Repeat: the booking window with the same client and procedure, a week later.
      await longPress(page, `calendar-booking-${id}`);
      await page.getByTestId("booking-menu-repeat").click();
      await expect(menu).toHaveCount(0);
      await expect(page.getByTestId("manual-booking-selected-client")).toContainText("Մենյու Թեստ");
      const weekLater = new Date(`${date}T00:00:00`);
      weekLater.setDate(weekLater.getDate() + 7);
      const iso = `${weekLater.getFullYear()}-${String(weekLater.getMonth() + 1).padStart(2, "0")}-${String(weekLater.getDate()).padStart(2, "0")}`;
      await expect(page.getByTestId("manual-booking-date")).toHaveValue(iso);
      await expect(page.getByTestId("manual-booking-end")).toHaveValue(`${String(Number(hour) + 1).padStart(2, "0")}:00`);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Փակել" }).first().click().catch(() => undefined);

      // Delete a future visit: asks first, then cancels it.
      await longPress(page, `calendar-booking-${id}`);
      await page.getByTestId("booking-menu-delete").click();
      await expect(page.getByTestId("booking-menu-delete-confirm")).toContainText("չեղարկման հաղորդագրություն");
      await page.getByTestId("booking-menu-delete-yes").click();
      await expect(menu).toHaveCount(0);
      await expect(page.getByTestId(`calendar-booking-${id}`)).toHaveCount(0);
      const bookings = await (await page.request.get("/api/admin/bookings")).json();
      expect(bookings.bookings.find((booking: { id: string }) => booking.id === id).status).toBe("cancelled");
      expect(errors).toEqual([]);
    });
  }
});

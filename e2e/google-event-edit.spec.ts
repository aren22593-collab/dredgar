import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { nextWeekday } from "./seed.mjs";

// Runs after admin.spec.ts (file order), which expects the seeded event untouched.
test.describe("calendar: the doctor's Google events can be changed and deleted", () => {
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    test(`tap a Google event: change title and time, then delete (${label})`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await presetLanguage(context, "hy");
      const errors = trackPageErrors(page);
      await loginAsAdmin(page);
      const date = nextWeekday(new Date(), 2);
      await page.goto("/admin/calendar");
      if (width < 1024) {
        await page.getByTestId("calendar-view-day").click();
      } else {
        await page.getByTestId("calendar-view-week").click();
      }
      const column = page.getByTestId(`calendar-column-${date}`);
      await expect(page.locator('[data-testid^="calendar-column-"]').first()).toBeVisible();
      for (let step = 0; step < 14 && !(await column.isVisible()); step += 1) {
        await page.getByRole("button", { name: /Առաջ|Հաջորդ/ }).first().click();
        await page.waitForTimeout(400);
      }
      const event = column.getByTestId("calendar-google-event").first();
      await expect(event).toBeVisible();
      await event.click();

      const modal = page.getByTestId("google-event-modal");
      await expect(modal).toBeVisible();
      if (label === "computer") {
        await modal.getByTestId("google-event-summary").fill("Ջիմ");
        await modal.getByTestId("google-event-start").fill("08:00");
        await modal.getByTestId("google-event-end").fill("09:30");
        await page.screenshot({ path: "test-results/screenshots/google-event-modal-computer.png" });
        await modal.getByTestId("google-event-save").click();
        await expect(modal).toHaveCount(0);
        await expect(column.getByTestId("calendar-google-event").first()).toContainText("Ջիմ");
        await expect(column.getByTestId("calendar-google-event").first()).toContainText("08:00");
      } else {
        await expect(modal.getByTestId("google-event-summary")).toHaveValue("Ջիմ");
        await page.screenshot({ path: "test-results/screenshots/google-event-modal-phone.png" });
        page.once("dialog", (dialog) => void dialog.accept());
        await modal.getByTestId("google-event-delete").click();
        await expect(modal).toHaveCount(0);
        await expect(column.getByTestId("calendar-google-event")).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });
  }
});

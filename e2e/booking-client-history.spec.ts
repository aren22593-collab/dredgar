import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("booking details: the client's history", () => {
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    test(`"History" under the name opens the client's services history (${label})`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await presetLanguage(context, "hy");
      const errors = trackPageErrors(page);
      await loginAsAdmin(page);
      await page.goto("/admin/calendar");
      await page.getByTestId("calendar-view-week").click();
      const booking = page.getByTestId(`calendar-booking-${SEED.bookings.pending}`);
      await expect(page.locator('[data-testid^="calendar-column-"]').first()).toBeVisible();
      if (!(await booking.isVisible())) {
        await page.getByRole("button", { name: /Առաջ|Հաջորդ/ }).first().click();
      }
      await booking.click();

      const link = page.getByTestId("booking-client-history");
      await expect(link).toHaveText("Պատմություն");
      await expect(link).toBeInViewport();
      await page.screenshot({ path: `test-results/screenshots/booking-history-link-${label}.png` });

      await link.click();
      await expect(page).toHaveURL(/\/admin\/clients\/.+\?tab=history/);
      // The History tab is the open one.
      await expect(page.getByRole("button", { name: "Պատմություն", exact: true }).first()).toHaveClass(/bg-ink/);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `test-results/screenshots/booking-history-page-${label}.png` });
      expect(errors).toEqual([]);
    });
  }
});

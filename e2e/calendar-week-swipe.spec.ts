import { expect, type Page, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, resetDayHours, trackPageErrors } from "./helpers";
import { nextWeekday } from "./seed.mjs";

/** Week view, moved forward until the week of `date` is shown. */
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

/** A sideways mouse drag across the calendar. */
async function drag(page: Page, dx: number) {
  const area = page.getByTestId("calendar-swipe-area");
  await area.scrollIntoViewIfNeeded();
  const box = (await area.boundingBox())!;
  const viewport = page.viewportSize()!;
  const top = Math.max(box.y, 0);
  const bottom = Math.min(box.y + box.height, viewport.height);
  const y = top + (bottom - top) / 2;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

test.describe("calendar: swipe weeks, tap a day for its settings, personal events in their own colour", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "hy");
  });

  for (const [name, width, height] of [["Mac", 1440, 900], ["phone", 390, 844]] as const) {
    test(`on ${name}`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height });
      await loginAsAdmin(page);
      const date = nextWeekday(new Date(), name === "Mac" ? 15 : 16);
      const note = await page.evaluate(async (date) => {
        const response = await fetch("/api/admin/calendar/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, text: "Swipe test personal", startTime: "12:00", endTime: "13:00" })
        });
        return response.json();
      }, date);
      expect(note.success).toBe(true);

      await showWeekOf(page, date);
      const title = page.getByTestId("calendar-period-title");
      const week = await title.innerText();

      // Drag left: next week; drag right: back. A drag does not open a free time.
      await drag(page, -250);
      await expect(title).not.toHaveText(week);
      await expect(page.getByTestId("add-choice-modal")).toHaveCount(0);
      await drag(page, 250);
      await expect(title).toHaveText(week);

      // A sideways trackpad scroll moves the week too.
      await page.getByTestId("calendar-swipe-area").hover();
      await page.mouse.wheel(300, 0);
      await expect(title).not.toHaveText(week);
      await page.waitForTimeout(800);
      await page.mouse.wheel(-300, 0);
      await expect(title).toHaveText(week);

      // The personal event has its own colour, unlike bookings.
      const personal = page.getByTestId(`calendar-column-${date}`).getByTestId("calendar-note");
      await expect(personal).toHaveAttribute("data-personal", "true");
      await expect(personal).toHaveClass(/bg-purple-600/);
      await expect(page.getByTestId("calendar-personal-legend")).toBeVisible();

      // A tap on the day at the top: date, "Day off" and "Special hours", Cancel / Save.
      await page.getByTestId(`calendar-day-header-${date}`).click();
      const modal = page.getByTestId("day-hours-modal");
      await expect(modal.getByTestId("day-hours-toggle-off")).toBeEnabled();
      await expect(modal.getByTestId("day-hours-toggle-off")).toHaveAttribute("aria-checked", "false");
      await expect(modal.getByTestId("day-hours-toggle-special")).toHaveAttribute("aria-checked", "false");
      await expect(modal.getByTestId("day-hours-start")).toHaveCount(0);
      const box = (await modal.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);

      await modal.getByTestId("day-hours-toggle-special").click();
      await modal.getByTestId("day-hours-start").fill("11:00");
      await modal.getByTestId("day-hours-end").fill("15:00");
      await modal.getByTestId("day-hours-save").click();
      await expect(modal).toHaveCount(0);
      await expect(page.getByTestId(`calendar-override-${date}`)).toContainText("11:00–15:00");

      // The switches exclude each other: a day off turns the special hours off.
      await page.getByTestId(`calendar-day-header-${date}`).click();
      await expect(modal.getByTestId("day-hours-toggle-special")).toHaveAttribute("aria-checked", "true");
      await modal.getByTestId("day-hours-toggle-off").click();
      await expect(modal.getByTestId("day-hours-toggle-special")).toHaveAttribute("aria-checked", "false");
      await modal.getByTestId("day-hours-save").click();
      await expect(modal).toHaveCount(0);
      await expect(page.getByTestId(`calendar-override-${date}`)).toContainText("Հանգստյան օր");

      // Both off: the weekly schedule again.
      await page.getByTestId(`calendar-day-header-${date}`).click();
      await resetDayHours(page);
      await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);

      // Cancel changes nothing.
      await page.getByTestId(`calendar-day-header-${date}`).click();
      await modal.getByTestId("day-hours-toggle-off").click();
      await modal.getByTestId("day-hours-cancel").click();
      await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);

      await page.evaluate(async (id) => {
        await fetch(`/api/admin/calendar/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
      }, note.note.id as string);
      expect(errors).toEqual([]);
    });
  }
});

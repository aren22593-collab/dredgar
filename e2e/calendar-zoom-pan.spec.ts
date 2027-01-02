import { expect, type Page, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";

/** A sideways mouse drag across the calendar. */
async function drag(page: Page, dx: number) {
  const area = page.getByTestId("calendar-swipe-area");
  await area.scrollIntoViewIfNeeded();
  const box = (await area.boundingBox())!;
  const viewport = page.viewportSize()!;
  const y = Math.max(box.y, 0) + (Math.min(box.y + box.height, viewport.height) - Math.max(box.y, 0)) / 2;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

const scrollLeft = (page: Page) =>
  page.getByTestId("calendar-week-grid").evaluate((grid) => Math.round(grid.scrollLeft));
const maxScroll = (page: Page) =>
  page.getByTestId("calendar-week-grid").evaluate((grid) => grid.scrollWidth - grid.clientWidth);

// Widened days (zoom): a sideways swipe moves the days; only a new swipe at the edge changes the week.
test.describe("calendar: widened days scroll sideways before the week changes", () => {
  for (const [name, width] of [["Mac", 1440], ["phone", 390]] as const) {
    test(`on ${name}`, async ({ page, context }) => {
      await presetLanguage(context, "hy");
      await context.addInitScript(() => {
        window.localStorage.setItem("dr_edgar_admin_calendar_zoom", JSON.stringify({ x: 2.5, y: 1 }));
      });
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height: 844 });
      await loginAsAdmin(page);
      await page.goto("/admin/calendar");
      await page.getByTestId("calendar-view-week").click();
      const grid = page.getByTestId("calendar-week-grid");
      await expect(grid).toHaveAttribute("data-zoom-x", "2.50");
      const title = page.getByTestId("calendar-period-title");
      const week = await title.innerText();
      await grid.evaluate((element) => {
        element.scrollLeft = 0;
      });

      // Drag left: the days move, the week stays.
      await drag(page, -200);
      await expect(title).toHaveText(week);
      expect(await scrollLeft(page)).toBeGreaterThan(50);

      // A sideways trackpad scroll moves the days too.
      const before = await scrollLeft(page);
      await grid.hover();
      await page.mouse.wheel(150, 0);
      await expect.poll(() => scrollLeft(page)).toBeGreaterThan(before);
      await expect(title).toHaveText(week);

      // At the right edge, a new drag left changes the week; the new week opens at its Monday.
      await grid.evaluate((element) => {
        element.scrollLeft = element.scrollWidth;
      });
      expect(await scrollLeft(page)).toBeGreaterThanOrEqual((await maxScroll(page)) - 2);
      await drag(page, -200);
      await expect(title).not.toHaveText(week);
      await expect.poll(() => scrollLeft(page)).toBeLessThan(5);
      expect(errors).toEqual([]);
    });
  }
});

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
      await expect(personal).toHaveClass(/border-\[#c9d4ff\]/);
      await expect(page.getByTestId("calendar-personal-legend")).toBeVisible();
      // Its time is closed: no free time 12:00 or 12:30 that day, and the doctor cannot book over it.
      await expect(page.getByTestId(`free-slot-${date}-12:00`)).toHaveCount(0);
      await expect(page.getByTestId(`free-slot-${date}-12:30`)).toHaveCount(0);
      // (From the test, not the page: a refused request would be a console error there.)
      const over = await page.request.post("/api/admin/bookings/manual", {
        data: { fullName: "Անձնական Թեստ", phone: "+37494777124", selectedServiceIds: ["consultation-primary"], date, startTime: "12:00", endTime: "12:30", status: "confirmed" }
      });
      expect(over.status()).toBe(409);
      expect((await over.json()).code).toBe("personal_event_time");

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

  test("size: buttons, Ctrl + wheel and two fingers make the grid taller / wider; bookings are dark with white text", async ({ page, context }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsAdmin(page);
    await page.evaluate(() => window.localStorage.removeItem("dr_edgar_admin_calendar_zoom"));
    const date = nextWeekday(new Date(), 17);
    const created = await page.evaluate(async (date) => {
      const response = await fetch("/api/admin/bookings/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Չափս Թեստ", phone: "+37494777123", selectedServiceIds: ["consultation-primary"], date, startTime: "12:00", endTime: "12:30", status: "confirmed" })
      });
      return response.json();
    }, date);
    await showWeekOf(page, date);

    // All 24 hours, 00:00–24:00, are there; the frame opens near the start of the working day.
    const rowsOf = page.getByTestId("calendar-week-grid").locator("[data-row-minutes]");
    await expect(rowsOf).toHaveCount(48);
    await expect(rowsOf.first()).toHaveAttribute("data-row-minutes", "0");
    await expect(page.getByTestId("calendar-week-grid").getByTestId("calendar-day-end")).toHaveText("24:00");
    await expect(rowsOf.last()).toHaveAttribute("data-row-minutes", "1410");
    expect(await page.getByTestId("calendar-week-grid").evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

    const booking = page.getByTestId(`calendar-booking-${created.booking.id}`);
    await expect(booking).toHaveClass(/text-white/);
    await expect(booking).toHaveClass(/bg-slate-600/);

    const grid = page.getByTestId("calendar-week-grid");
    const height = async () => (await booking.boundingBox())!.height;
    const width = async () => (await grid.locator("> div").boundingBox())!.width;
    const baseHeight = await height();
    const baseWidth = await width();

    await page.getByTestId("calendar-zoom-taller").click();
    await expect.poll(height).toBeGreaterThan(baseHeight * 1.2);
    await page.getByTestId("calendar-zoom-wider").click();
    await expect.poll(width).toBeGreaterThan(baseWidth * 1.2);
    // The time column stays and the days scroll sideways.
    expect(await grid.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

    // The size is remembered on this device.
    await page.reload();
    await expect(page.getByTestId("calendar-zoom-reset")).toBeVisible();
    await page.getByTestId("calendar-zoom-reset").click();
    await expect(page.getByTestId("calendar-zoom-reset")).toHaveCount(0);
    await expect(grid).toHaveAttribute("data-zoom-y", "1.00");

    // Ctrl + mouse wheel (and a trackpad pinch): bigger, then smaller.
    await page.getByTestId("calendar-swipe-area").hover();
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -100);
    await page.keyboard.up("Control");
    await expect.poll(async () => Number(await grid.getAttribute("data-zoom-y"))).toBeGreaterThan(1.5);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, 100);
    await page.keyboard.up("Control");
    await expect.poll(async () => Number(await grid.getAttribute("data-zoom-y"))).toBeLessThan(1.1);
    await page.getByTestId("calendar-zoom-reset").click().catch(() => undefined);

    // Two fingers on a touch screen: spread up and down = taller, sideways = wider.
    const area = page.getByTestId("calendar-swipe-area");
    await area.scrollIntoViewIfNeeded();
    const box = (await area.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = Math.max(box.y, 0) + 250;
    const cdp = await context.newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: Array<{ x: number; y: number }>) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await touch("touchStart", [{ x: cx, y: cy - 50 }, { x: cx + 5, y: cy + 50 }]);
    for (let step = 1; step <= 5; step += 1) {
      await touch("touchMove", [{ x: cx, y: cy - 50 - step * 10 }, { x: cx + 5, y: cy + 50 + step * 10 }]);
    }
    await touch("touchEnd", []);
    await expect.poll(async () => Number(await grid.getAttribute("data-zoom-y"))).toBeGreaterThan(1.5);
    await expect(grid).toHaveAttribute("data-zoom-x", "1.00");
    await touch("touchStart", [{ x: cx - 100, y: cy }, { x: cx + 100, y: cy + 5 }]);
    for (let step = 1; step <= 5; step += 1) {
      await touch("touchMove", [{ x: cx - 100 - step * 20, y: cy }, { x: cx + 100 + step * 20, y: cy + 5 }]);
    }
    await touch("touchEnd", []);
    await expect.poll(async () => Number(await grid.getAttribute("data-zoom-x"))).toBeGreaterThan(1.5);
    // A zoom never opens a free time.
    await expect(page.getByTestId("add-choice-modal")).toHaveCount(0);
    await page.getByTestId("calendar-zoom-reset").click();
    expect(errors).toEqual([]);
  });
});

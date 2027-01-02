import { expect, type Locator, type Page, test } from "@playwright/test";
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

async function longPress(page: Page, block: Locator) {
  await block.scrollIntoViewIfNeeded();
  const box = (await block.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(10, box.height / 2));
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

test.describe("calendar: long press on a personal event = move / delete", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "hy");
  });

  for (const [name, width, height, offset] of [["Mac", 1440, 900, 20], ["phone", 390, 844, 21]] as const) {
    test(`on ${name}`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height });
      await loginAsAdmin(page);
      const date = nextWeekday(new Date(), offset);
      const text = `Անձնական մենյու ${name}`;
      const created = await (
        await page.request.post("/api/admin/calendar/notes", { data: { date, text, startTime: "06:00", endTime: "07:00" } })
      ).json();
      expect(created.success).toBe(true);
      await showWeekOf(page, date);
      const note = page.getByTestId(`calendar-column-${date}`).getByTestId("calendar-note").filter({ hasText: text });

      // A long press opens the small window with move and delete; the release is not a tap.
      await longPress(page, note);
      const menu = page.getByTestId("personal-menu");
      await expect(menu).toBeVisible();
      await expect(menu).toContainText(text);
      await expect(page.getByTestId("calendar-note-modal")).toHaveCount(0);
      const box = (await menu.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);

      // Early hours, where no test booking sits on top of it.
      // Move: same length, new start time.
      await page.getByTestId("personal-menu-move").click();
      await page.getByTestId("personal-menu-move-time").fill("07:30");
      await expect(page.getByTestId("personal-menu-move-form")).toContainText("07:30–08:30");
      await page.getByTestId("personal-menu-move-save").click();
      await expect(menu).toHaveCount(0);
      const moved = await (await page.request.get(`/api/admin/calendar/notes?from=${date}&to=${date}`)).json().catch(() => null);
      if (moved?.notes) {
        expect(moved.notes.find((item: { text: string }) => item.text === text)).toMatchObject({ startTime: "07:30", endTime: "08:30" });
      }
      const movedNote = page.getByTestId(`calendar-column-${date}`).getByTestId("calendar-note").filter({ hasText: text }).filter({ hasText: "07:30" });
      await expect(movedNote).toBeVisible();

      // Delete, after a confirmation.
      await longPress(page, movedNote);
      await page.getByTestId("personal-menu-delete").click();
      await expect(page.getByTestId("personal-menu-delete-confirm")).toContainText("կբացվի գրանցման համար");
      await page.getByTestId("personal-menu-delete-yes").click();
      await expect(menu).toHaveCount(0);
      await expect(page.getByTestId(`calendar-column-${date}`).getByTestId("calendar-note").filter({ hasText: text })).toHaveCount(0);

      // A short tap still opens the note for editing.
      await page.request.post("/api/admin/calendar/notes", { data: { date, text: `${text} 2`, startTime: "06:00", endTime: "06:30" } });
      await showWeekOf(page, date);
      await page.getByTestId(`calendar-column-${date}`).getByTestId("calendar-note").filter({ hasText: `${text} 2` }).click();
      await expect(page.getByTestId("calendar-note-modal")).toBeVisible();
      await page.getByTestId("calendar-note-delete").click().catch(() => undefined);
      expect(errors).toEqual([]);
    });
  }
});

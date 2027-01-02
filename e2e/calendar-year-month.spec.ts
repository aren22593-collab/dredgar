import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage } from "./helpers";

// The year / month picker in the calendar header opens that month in the month view.
test("calendar: year and month pickers", async ({ page, context }) => {
  await presetLanguage(context, "hy");
  await loginAsAdmin(page);
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin/calendar");
    await page.getByTestId("calendar-view-week").click();
    await expect(page.getByTestId("calendar-year")).toBeVisible();
    await page.screenshot({ path: `test-results/screenshots/ym-week-${label}.png` });
    await page.getByTestId("calendar-year").selectOption("2026");
    await page.getByTestId("calendar-month").selectOption("11");
    await expect(page.getByTestId("calendar-view-month")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("calendar-period-title")).toHaveText(/2026/);
    await page.screenshot({ path: `test-results/screenshots/ym-month-${label}.png` });
  }
});

// "Refresh" goes back to this week in the Week view.
test("calendar: refresh returns to this week", async ({ page, context }) => {
  await presetLanguage(context, "hy");
  await loginAsAdmin(page);
  await page.goto("/admin/calendar");
  await page.getByTestId("calendar-view-week").click();
  const thisWeek = await page.getByTestId("calendar-period-title").textContent();
  await page.getByTestId("calendar-year").selectOption("2026");
  await page.getByTestId("calendar-month").selectOption("5");
  await expect(page.getByTestId("calendar-view-month")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("calendar-refresh").click();
  await expect(page.getByTestId("calendar-view-week")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("calendar-period-title")).toHaveText(thisWeek ?? "");
  await expect(page.getByTestId("calendar-year")).toHaveValue(String(new Date().getFullYear()));
});

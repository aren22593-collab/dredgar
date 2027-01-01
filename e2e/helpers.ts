import fs from "node:fs";
import path from "node:path";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { E2E_ADMIN_PASSWORD } from "./seed.mjs";

export type Lang = "hy" | "ru" | "en";
export const LANGS: Lang[] = ["hy", "ru", "en"];

const screenshotDir = path.join(process.cwd(), "test-results", "screenshots");

/** Saves a full-page screenshot to test-results/screenshots/<name>.png. */
export async function snap(page: Page, name: string) {
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), fullPage: true });
}

/** Presets the remembered language of the landing page and the admin. */
export async function presetLanguage(context: BrowserContext, lang: Lang) {
  await context.addInitScript((value) => {
    window.localStorage.setItem("dr_edgar_site_language", value);
    window.localStorage.setItem("dr_edgar_admin_language", value);
  }, lang);
}

export async function loginAsAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.locator("input[type=password]").fill(E2E_ADMIN_PASSWORD);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

/** Collects uncaught page errors and console errors (e.g. hydration). */
export function trackPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

/** A day button of the booking page's calendar; moves the calendar to that day's month first. */
export async function showCalendarDay(page: Page, date: string) {
  const box = page.getByTestId("overview-calendar");
  // Wait until the calendar knows how free its days are (it may still move to the first bookable month).
  await expect(box.locator('[data-status="free"], [data-status="few"], [data-status="full"]').first()).toBeAttached();
  const target = date.slice(0, 7);
  for (let i = 0; i < 6; i += 1) {
    const shown = (await box.getAttribute("data-month")) ?? target;
    if (shown === target) break;
    await page.getByTestId(`overview-${shown < target ? "next" : "prev"}-month`).click();
    await expect(box).not.toHaveAttribute("data-month", shown);
  }
  const day = page.getByTestId(`book-day-${date}`);
  await day.scrollIntoViewIfNeeded();
  return day;
}

/** Waits until the times part of the form shows that day's times, the nearest ones or "none". */
export async function waitForTimes(page: Page) {
  await expect(
    page.locator('[data-testid^="booking-slot-"], [data-testid^="booking-suggestion-"], [data-testid="booking-no-times"]').first()
  ).toBeVisible();
}

/**
 * The booking page (/book), one step per screen: picks the day (or "nearest
 * free day"), chooses the treatments, continues, and waits for the free times.
 */
export async function startBooking(page: Page, serviceIds: string[], date?: string) {
  await page.goto("/book");
  if (date) {
    await (await showCalendarDay(page, date)).click();
    await page.getByTestId("book-next").click();
  } else {
    await page.getByTestId("book-skip-day").click();
  }
  for (const id of serviceIds) {
    await page.getByTestId(`service-toggle-${id}`).click();
  }
  await page.getByTestId("book-next").click();
  await waitForTimes(page);
}

/** Step 3 -> 4: the time is chosen, open the name/phone step. */
export async function goToDetails(page: Page) {
  await page.getByTestId("book-next").click();
  await expect(page.getByTestId("booking-first-name")).toBeVisible();
}

/** Month view, then a tap on the selected day: its panel has "Add" and "Day hours". */
export async function openDayPanel(page: Page) {
  const month = page.getByTestId("calendar-view-month");
  await expect(async () => {
    await month.click();
    await expect(month).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  await page.locator('[data-testid^="month-day-"][data-selected="true"]').click();
  await expect(page.getByTestId("day-panel-add")).toBeVisible();
}

/**
 * In the open day window: both switches off (the weekly schedule) and save.
 * The window closes when nothing else needs confirming.
 */
export async function resetDayHours(page: Page) {
  const modal = page.getByTestId("day-hours-modal");
  // The switches show the day's real state once the weekly hours have loaded.
  await expect(modal.getByTestId("day-hours-toggle-off")).toBeEnabled();
  for (const id of ["day-hours-toggle-off", "day-hours-toggle-special"]) {
    const toggle = modal.getByTestId(id);
    if ((await toggle.getAttribute("aria-checked")) === "true") await toggle.click();
  }
  await modal.getByTestId("day-hours-save").click();
  await expect(modal).toHaveCount(0);
}

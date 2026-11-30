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

/** A day button of a booking calendar (the calendar shows the whole booking window). */
export async function showCalendarDay(page: Page, calendar: "overview" | "times", date: string) {
  const prefix = calendar === "overview" ? "book-day-" : "booking-date-";
  const day = page.getByTestId(`${prefix}${date}`);
  await day.scrollIntoViewIfNeeded();
  return day;
}

/**
 * Opens the booking page (/book), picks the preferred day (or "any day"),
 * chooses the treatments and waits for the free times (step 3).
 */
export async function startBooking(page: Page, serviceIds: string[], preferredDate?: string) {
  await page.goto("/book");
  if (preferredDate) {
    await (await showCalendarDay(page, "overview", preferredDate)).click();
    await page.getByTestId("book-next").click();
  } else {
    await page.getByTestId("book-any-day").click();
  }
  for (const id of serviceIds) {
    await page.getByTestId(`service-toggle-${id}`).click();
  }
  await page.getByTestId("book-next").click();
  await expect(page.getByTestId("times-calendar")).toBeVisible();
}

/** Step 3: shows and clicks a day in the times calendar. */
export async function chooseBookingDate(page: Page, date: string) {
  await (await showCalendarDay(page, "times", date)).click();
}

/** Step 3 -> 4: the time is chosen, open the name/phone form. */
export async function goToDetails(page: Page) {
  await page.getByTestId("book-next").click();
  await expect(page.getByTestId("booking-first-name")).toBeVisible();
}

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
 * Opens the booking page (/book), picks the day in the calendar (if given),
 * chooses the treatments and waits for the free times.
 */
export async function startBooking(page: Page, serviceIds: string[], date?: string) {
  await page.goto("/book");
  if (date) {
    await (await showCalendarDay(page, date)).click();
  }
  for (const id of serviceIds) {
    await page.getByTestId(`service-toggle-${id}`).click();
  }
  await waitForTimes(page);
}

/** Picks (or changes) the day in the calendar at the top of the page. */
export async function chooseBookingDate(page: Page, date: string) {
  await (await showCalendarDay(page, date)).click();
  await waitForTimes(page);
}

/** The name/phone part of the form (on the same page, further down). */
export async function goToDetails(page: Page) {
  await page.getByTestId("booking-first-name").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("booking-first-name")).toBeVisible();
}

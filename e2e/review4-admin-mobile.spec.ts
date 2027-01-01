import { expect, test, type Locator, type Page } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, snap, startBooking, trackPageErrors, openDayPanel, resetDayHours } from "./helpers";
import { nextWeekday } from "./seed.mjs";

/**
 * Review 4 (doctor, 390 px, Armenian): the result tables of group messages and
 * day hours need no sideways scrolling even with long names; the procedure list
 * of the doctor's booking form is not squeezed into a small scrolling box.
 */

const LONG = "Ալեքսանդրապոլցյան-Տեր-Գրիգորյան";

const adminPost = (page: Page, url: string, body: unknown) =>
  page.evaluate(
    async ({ url, body }) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    { url, body }
  );

/** Elements inside `root` that scroll sideways or stick out of the screen. */
async function sidewaysIssues(root: Locator) {
  return root.evaluate((el) => {
    const out: string[] = [];
    const vw = window.innerWidth;
    for (const node of [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))] as HTMLElement[]) {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (rect.width === 0) continue;
      // Chip rows and date strips (flex rows) are meant to scroll sideways; tables are not.
      const chipRow = node.querySelector("table") === null;
      if (!chipRow && /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) {
        out.push(`scrolls: <${node.tagName.toLowerCase()} class="${node.className}"> ${node.scrollWidth}>${node.clientWidth}`);
      }
      if (rect.right > vw + 1 && node.closest("[class*=overflow-x-auto]") === null) {
        out.push(`sticks out: <${node.tagName.toLowerCase()}> right=${Math.round(rect.right)}`);
      }
    }
    return out;
  });
}

async function openDay(page: Page, date: string) {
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
  // A tap on the day opens its settings; the Day view then shows that day.
  await header.click();
  await page.getByTestId("day-hours-cancel").click();
  await page.getByTestId("calendar-view-day").click();
  await expect(page.getByTestId(`calendar-column-${date}`)).toBeVisible();
}

test.describe("review4: doctor at 390 px (Armenian)", () => {
  test.beforeEach(async ({ page, context }) => {
    await presetLanguage(context, "hy");
    await page.setViewportSize({ width: 390, height: 844 });
  });

  for (const width of [360, 390, 768]) {
    test(`calendar at ${width}: all seven days of the week, and the whole month width, are on the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await loginAsAdmin(page);
      await page.goto("/admin/calendar");
      for (const view of ["week", "month"]) {
        await expect(async () => {
          await page.getByTestId(`calendar-view-${view}`).click();
          await expect(page.getByTestId(`calendar-view-${view}`)).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
        }).toPass();
        if (view === "week") {
          const headers = page.locator('[data-testid^="calendar-day-header-"]');
          await expect(headers).toHaveCount(7);
          for (const header of await headers.all()) {
            const box = (await header.boundingBox())!;
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    });
  }

  test("group message result table with long names: no sideways scrolling", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    for (let i = 1; i <= 3; i += 1) {
      const r = await adminPost(page, "/api/admin/clients", { fullName: `Ռևյու4 ${LONG} ${i}`, phone: `+3749444410${i}`, preferredChannel: i === 2 ? "whatsapp" : "sms" });
      expect(r.status, JSON.stringify(r.body)).toBe(200);
    }
    await page.goto("/admin/clients");
    await page.getByPlaceholder("Որոնել անունով կամ հեռախոսահամարով").first().fill("Ռևյու4");
    await expect(page.getByTestId("clients-select-filtered")).toContainText("(3)");
    await page.getByTestId("clients-select-filtered").click();
    await page.getByTestId("clients-send-message").click();
    const modal = page.getByTestId("group-message-modal");
    await modal.getByLabel(/Կարևոր տեղեկություն/).check();
    await modal.getByTestId("group-message-text").fill("{{clientName}}, վաղը կլինիկան փակ է։");
    page.once("dialog", (d) => void d.accept());
    await modal.getByRole("button", { name: "Ուղարկել", exact: true }).click();
    await expect(modal.locator("[data-testid^=group-result-]")).toHaveCount(3);
    await snap(page, "review4-group-result-long-names-mobile-hy");
    expect(await sidewaysIssues(modal)).toEqual([]);
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    expect(errors).toEqual([]);
  });

  test("day-hours result table with a long name: no sideways scrolling, notify on", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 16);
    const r = await adminPost(page, "/api/admin/bookings/manual", {
      fullName: `Ռևյու4 ${LONG}`,
      phone: "+37494444110",
      selectedServiceIds: ["consultation-primary"],
      date,
      startTime: "12:00",
      endTime: "12:30",
      status: "confirmed"
    });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const booking = r.body.booking as { id: string };
    await openDay(page, date);
    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    const modal = page.getByTestId("day-hours-modal");
    await modal.getByTestId("day-hours-toggle-off").click();
    await modal.getByTestId("day-hours-save").click();
    await expect(modal.getByTestId(`day-hours-affected-${booking.id}`)).toBeVisible();
    expect(await sidewaysIssues(modal), "affected list").toEqual([]);
    await modal.getByTestId("day-hours-confirm").click();
    await expect(modal.getByTestId(`day-hours-result-${booking.id}`)).toContainText(/Ուղարկված է|Հերթում է/);
    await snap(page, "review4-day-hours-result-mobile-hy");
    expect(await sidewaysIssues(modal), "result table").toEqual([]);
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    await resetDayHours(page);
    await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("doctor's booking form: the procedure list is not a small scrolling box", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    const services = page.getByTestId("manual-booking-services");
    await expect(services).toBeVisible();
    // Procedures appear after a category is picked.
    await expect(page.getByTestId("manual-booking-pick-hint")).toBeVisible();
    await page.getByTestId("manual-booking-category").selectOption("all");
    const boxes = await services.evaluate((el) =>
      Array.from(el.querySelectorAll<HTMLElement>("*"))
        .filter((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1)
        .map((n) => `${n.className} ${n.clientHeight}/${n.scrollHeight}`)
    );
    expect(boxes, "no inner vertical scroll box in the procedure list").toEqual([]);
    const labels = services.locator("label:has(input[type=checkbox])");
    expect(await labels.count()).toBeGreaterThan(0);
    const width = (await labels.first().boundingBox())!.width;
    expect(width, "procedure rows use the modal width").toBeGreaterThan(260);
    expect(await sidewaysIssues(services)).toEqual([]);
    // Picking two procedures shows them as chips and a total.
    await labels.nth(0).locator("input").check();
    if ((await labels.count()) > 1) await labels.nth(1).locator("input").check();
    await expect(page.getByTestId("manual-booking-selected-services")).toBeVisible();
    await expect(page.getByTestId("manual-booking-total")).toBeVisible();
    expect(await sidewaysIssues(services)).toEqual([]);
    await snap(page, "review4-manual-booking-procedures-mobile-hy");
    await page.getByRole("button", { name: "Չեղարկել" }).last().click();
    expect(errors).toEqual([]);
  });

  test("the client's view: the Maps link and booking channel buttons fit at 390 in ru/en", async ({ page, context }) => {
    for (const lang of ["ru", "en"] as const) {
      await presetLanguage(context, lang);
      await page.goto("/");
      const link = page.getByTestId("clinic-address-link").first();
      await expect(link).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
      await expect(link).toHaveAttribute("rel", /noopener/);
      await startBooking(page, ["consultation-primary"]);
      await page.getByTestId("booking-suggestion-0").click();
      await goToDetails(page);
      const channels = page.locator("[data-testid^=booking-channel-]");
      expect(await channels.count()).toBeGreaterThanOrEqual(2);
      expect(await sidewaysIssues(page.locator("body"))).toEqual([]);
    }
  });

  test("phone menu: one short row; \"More\" holds the other screens, the language, the site and logout", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");
    const nav = page.getByTestId("admin-mobile-nav");
    const box = (await nav.boundingBox())!;
    expect(box.height, "bottom menu is one row").toBeLessThan(100);
    await expect(nav.locator("a")).toHaveCount(4);
    await page.getByTestId("admin-more").click();
    const sheet = page.getByTestId("admin-more-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Կարգավորումներ");
    await expect(sheet.getByRole("button", { name: "Рус" })).toBeVisible();
    await expect(sheet).toContainText("Դուրս գալ");
    await sheet.getByRole("link", { name: "Կարգավորումներ" }).click();
    await expect(page).toHaveURL(/\/admin\/settings/);
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId("admin-more")).toHaveClass(/bg-ink/);
    expect(errors).toEqual([]);
  });
});

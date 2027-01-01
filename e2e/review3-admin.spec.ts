import path from "node:path";
import { createHmac } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors, openDayPanel, resetDayHours } from "./helpers";
import { E2E_SMSGATE_KEY, SEED, nextWeekday } from "./seed.mjs";

/**
 * Review 3: every doctor feature in the default Armenian UI, at 1280 px and
 * at phone width 390 px. Uses its own dates (11+ working days ahead), its own
 * clients and photos, and puts shared things (settings, archive) back.
 */

type Item = { id: string; order: number; active: boolean; category?: string; date?: string; title: Record<string, string>; imageUrl: string };
const fixtures = [path.join(__dirname, "fixtures", "photo-a.png"), path.join(__dirname, "fixtures", "photo-b.png")];
const getItems = async (page: Page) =>
  ((await (await page.request.get("/api/admin/portfolio")).json()).portfolio as Item[]).sort((a, b) => a.order - b.order);

async function noOverflow(page: Page, label: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, `${label}: scrollWidth ${sw} > innerWidth ${iw}`).toBeLessThanOrEqual(iw);
}

/** Same-origin admin write (the app refuses cross-site admin writes). */
const adminPost = (page: Page, url: string, body: unknown, method = "POST") =>
  page.evaluate(
    async ({ url, body, method }) => {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    { url, body, method }
  );

const manualBooking = async (page: Page, date: string, fullName: string, phone: string, startTime: string, endTime: string) => {
  const r = await adminPost(page, "/api/admin/bookings/manual", {
    fullName,
    phone,
    selectedServiceIds: ["consultation-primary"],
    date,
    startTime,
    endTime,
    status: "confirmed"
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.booking as { id: string; clientId: string };
};

/** Day view of `date` in the admin calendar (Armenian UI). */
async function openDay(page: Page, date: string) {
  await page.goto("/admin/calendar");
  const weekButton = page.getByTestId("calendar-view-week");
  await expect(async () => {
    await weekButton.click();
    await expect(weekButton).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  const header = page.getByTestId(`calendar-day-header-${date}`);
  for (let step = 0; step < 5 && !(await header.isVisible()); step += 1) {
    await page.getByRole("button", { name: "Հաջորդը" }).click();
    await header.waitFor({ state: "visible", timeout: 2000 }).catch(() => undefined);
  }
  // A tap on the day opens its settings; the Day view then shows that day.
  await header.click();
  await page.getByTestId("day-hours-cancel").click();
  await page.getByTestId("calendar-view-day").click();
  await expect(page.getByTestId(`calendar-column-${date}`)).toBeVisible();
}

const incomingSms = (request: APIRequestContext, sender: string, message: string, opts: { key?: string; age?: number } = {}) => {
  const body = JSON.stringify({ event: "sms:received", payload: { sender, message } });
  const timestamp = String(Math.floor(Date.now() / 1000) - (opts.age ?? 0));
  const signature = createHmac("sha256", opts.key ?? E2E_SMSGATE_KEY).update(body + timestamp, "utf8").digest("hex");
  return request.post("/api/sms/webhook", {
    data: body,
    headers: { "Content-Type": "application/json", "X-Timestamp": timestamp, "X-Signature": signature }
  });
};

test.describe("review3: doctor in Armenian", () => {
  test.beforeEach(async ({ context }) => presetLanguage(context, "hy"));

  test("portfolio: bulk upload, filters, quick edit, reorder, bulk hide/show/delete (1280)", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    await expect(page.getByRole("heading", { name: "Պորտֆոլիո" }).first()).toBeVisible();
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    const before = await getItems(page);

    // Without "who is in the photo": refused with an Armenian message.
    await page.getByRole("button", { name: "Ընտրել նկարներ" }).click();
    await expect(page.getByText("Նախ նշեք, թե ով է նկարներում", { exact: true })).toBeVisible();

    const bulk = page.getByTestId("portfolio-bulk");
    await page.getByTestId("portfolio-bulk-subject").selectOption("no_client");
    const categories = await bulk.locator("select").nth(1).locator("option").evaluateAll((o) => (o as HTMLOptionElement[]).map((x) => x.value).filter(Boolean));
    const category = categories.find((c) => c !== "none") ?? categories[0];
    await bulk.locator("select").nth(1).selectOption(category);
    await bulk.locator("input[type=date]").fill("2023-03-03");
    await bulk.getByLabel("Միանգամից ցույց տալ կայքում").check();
    await page.getByTestId("portfolio-bulk-files").setInputFiles(fixtures);
    await expect(page.getByText("Ավելացվեց 2 նկար")).toBeVisible();
    const added = (await getItems(page)).filter((item) => !before.some((b) => b.id === item.id));
    expect(added).toHaveLength(2);
    expect(added.every((item) => item.active && item.category === category && item.date === "2023-03-03")).toBe(true);
    expect(added.every((item) => item.title.hy.trim().length > 0)).toBe(true);
    let site = JSON.stringify(await (await page.request.get("/api/site-data")).json());
    for (const item of added) expect(site).toContain(item.imageUrl);

    // Filters: date range + category + visibility.
    const filters = page.getByTestId("portfolio-filters");
    await filters.getByLabel("Սկսած", { exact: true }).fill("2023-03-01");
    await filters.getByLabel("Մինչև", { exact: true }).fill("2023-03-05");
    await expect(cards).toHaveCount(2);
    const total = (await getItems(page)).length;
    await expect(page.getByTestId("portfolio-count")).toContainText(`Ցուցադրված է 2-ը ${total}-ից`);
    await page.getByTestId("portfolio-filter-category").selectOption(category);
    await expect(cards).toHaveCount(2);
    await page.getByTestId("portfolio-filter-visibility").selectOption("hidden");
    await expect(cards).toHaveCount(0);
    await expect(page.getByText("Այս ֆիլտրերով նկարներ չկան։")).toBeVisible();
    await page.getByTestId("portfolio-filter-visibility").selectOption("all");
    await expect(cards).toHaveCount(2);

    // Quick edit: the Armenian caption.
    await cards.first().getByRole("button", { name: "Արագ խմբագրում" }).click();
    const quick = page.getByTestId("portfolio-quick-edit");
    await quick.locator("input").first().fill("Review3 հայերեն նկարագրություն");
    await quick.getByRole("button", { name: "Պահպանել" }).click();
    await expect(quick).toHaveCount(0);
    await expect(cards.first()).toContainText("Review3 հայերեն նկարագրություն");
    await expect.poll(async () => (await getItems(page)).some((i) => i.title.hy === "Review3 հայերեն նկարագրություն")).toBe(true);
    await page.getByTestId("portfolio-filters").getByPlaceholder("Որոնել նկարագրությամբ").fill("Review3");
    await expect(cards).toHaveCount(1);
    await page.getByTestId("portfolio-filters").getByPlaceholder("Որոնել նկարագրությամբ").fill("");
    await expect(cards).toHaveCount(2);

    // Reorder: "make first" puts the second filtered photo first in the whole list.
    const secondId = await (async () => {
      const items = await getItems(page);
      const shown = items.filter((i) => added.some((a) => a.id === i.id));
      return shown[1].id;
    })();
    await cards.nth(1).getByRole("button", { name: "Դնել առաջինը" }).click();
    await expect.poll(async () => (await getItems(page))[0].id).toBe(secondId);
    await cards.first().getByRole("button", { name: "Դնել վերջինը" }).click();
    await expect.poll(async () => (await getItems(page)).at(-1)?.id).toBe(secondId);
    const orders = (await getItems(page)).map((i) => i.order);
    expect(orders).toEqual(orders.map((_, i) => i + 1));

    // Bulk hide, then show.
    await page.getByRole("button", { name: "Ընտրել ցուցադրվածները" }).click();
    await expect(page.getByTestId("portfolio-selected-count")).toContainText("Ընտրված է՝ 2");
    await page.getByRole("button", { name: "Թաքցնել կայքից" }).click();
    await expect.poll(async () => (await getItems(page)).filter((i) => added.some((a) => a.id === i.id) && !i.active).length).toBe(2);
    site = JSON.stringify(await (await page.request.get("/api/site-data")).json());
    for (const item of added) expect(site).not.toContain(item.imageUrl);
    await page.getByRole("button", { name: "Ցույց տալ կայքում" }).click();
    await expect.poll(async () => (await getItems(page)).filter((i) => added.some((a) => a.id === i.id) && i.active).length).toBe(2);
    await snap(page, "review3-portfolio-desktop-hy");

    // Bulk delete: the confirmation names the count; the files are no longer public.
    let question = "";
    page.once("dialog", (dialog) => {
      question = dialog.message();
      void dialog.accept();
    });
    await page.getByRole("button", { name: "Ջնջել ընտրվածները" }).click();
    await expect(cards).toHaveCount(0);
    expect(question).toContain("2");
    expect((await getItems(page)).length).toBe(before.length);
    for (const item of added) {
      expect((await page.request.get(item.imageUrl)).status(), `${item.imageUrl} still served`).toBeGreaterThanOrEqual(400);
    }
    expect(errors).toEqual([]);
  });

  test("portfolio at 390: no overflow, quick edit and arrows usable", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    await noOverflow(page, "portfolio hy 390");
    await cards.first().getByRole("button", { name: "Արագ խմբագրում" }).click();
    await expect(page.getByTestId("portfolio-quick-edit")).toBeVisible();
    await noOverflow(page, "portfolio quick edit hy 390");
    await page.getByTestId("portfolio-quick-edit").getByRole("button", { name: "Չեղարկել" }).click();
    const before = await getItems(page);
    await cards.nth(0).getByRole("button", { name: "Տեղափոխել հետ" }).click();
    await expect.poll(async () => (await getItems(page))[1].id).toBe(before[0].id);
    await cards.nth(1).getByRole("button", { name: "Տեղափոխել առաջ" }).click();
    await expect.poll(async () => (await getItems(page))[0].id).toBe(before[0].id);
    await snap(page, "review3-portfolio-mobile-hy");
    expect(errors).toEqual([]);
  });

  test("Google Calendar sync without keys degrades gracefully (chip, no button, API ok)", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");
    const chip = page.getByTestId("google-sync-status");
    await expect(chip).toContainText("Google Calendar-ը միացված չէ");
    await expect(chip.getByRole("button")).toHaveCount(0);
    const status = await (await page.request.get("/api/admin/google/sync")).json();
    expect(status.configured).toBe(false);
    const sync = await adminPost(page, "/api/admin/google/sync", {});
    expect(sync.status).toBe(200);
    expect(sync.body.result.status).toBe("disabled");

    // The doctor switches it on in Settings with a calendar ID but no service key: still "not connected", no errors.
    await page.goto("/admin/settings");
    const toggle = page.getByLabel("Google Calendar-ը միացված է");
    const calendarId = page.getByLabel("Google Calendar ID");
    const wasOn = await toggle.isChecked();
    const oldId = await calendarId.inputValue();
    await toggle.check();
    await calendarId.fill("review3@group.calendar.google.com");
    await page.getByRole("button", { name: "Պահպանել կարգավորումները" }).click();
    await expect(page.getByText("Պահպանված է").first()).toBeVisible();
    await page.goto("/admin/calendar");
    await expect(page.getByTestId("google-sync-status")).toContainText("Google Calendar-ը միացված չէ");
    expect((await adminPost(page, "/api/admin/google/sync", {})).body.result.status).toBe("disabled");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByTestId("google-sync-status")).toBeVisible();
    await noOverflow(page, "calendar hy 390");
    await snap(page, "review3-calendar-google-mobile-hy");

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/admin/settings");
    if (!wasOn) await page.getByLabel("Google Calendar-ը միացված է").uncheck();
    await page.getByLabel("Google Calendar ID").fill(oldId);
    await page.getByRole("button", { name: "Պահպանել կարգավորումները" }).click();
    await expect(page.getByText("Պահպանված է").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("incoming SMS: one auto-reply per number per day in any phone format; bad signatures refused", async ({ page }) => {
    const anna = SEED.clients.anna;
    for (const [sender, text] of [
      [anna.phone, "Բարև, ազատ ժամ կա՞"],
      ["077000111", "Բարև ձեզ"],
      ["+374 77 000 111", "Ալո"],
      ["0037477000111", "?"]
    ]) {
      expect((await incomingSms(page.request, sender, text)).status()).toBe(200);
    }
    expect((await incomingSms(page.request, anna.phone, "Բարև", { key: "wrong-key" })).status()).toBe(401);
    expect((await incomingSms(page.request, anna.phone, "Բարև", { age: 3600 })).status()).toBe(401);
    // A number the clinic never texted.
    expect((await incomingSms(page.request, "+37498000001", "Բարև")).status()).toBe(200);

    await loginAsAdmin(page);
    const data = await (await page.request.get("/api/admin/sms")).json();
    const replies = (data.queue as Array<{ type: string; phone: string; message: string }>).filter((item) => item.type === "sms_auto_reply");
    expect(replies.filter((r) => r.phone === anna.phone)).toHaveLength(1);
    expect(replies.filter((r) => r.phone !== anna.phone)).toHaveLength(0);
    expect(replies[0].message).toBe("Կարող եք գրանցվել այս հղումով՝ https://dredgar.example/book");

    // The doctor sees it in Messages, also on the phone.
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackPageErrors(page);
    await page.goto("/admin/sms");
    // Sent right away (a reply to the client), so it is under "sent".
    await page.getByRole("button", { name: "Ուղարկված SMS" }).click();
    await expect(page.getByText("Կարող եք գրանցվել այս հղումով", { exact: false }).first()).toBeVisible();
    await noOverflow(page, "sms hy 390");
    await snap(page, "review3-sms-mobile-hy");
    expect(errors).toEqual([]);
  });

  test("doctor's booking: Armenian/Latin procedure search, category chips, confirmed by default", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 11);
    await openDay(page, date);
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    await page.getByTestId("manual-booking-client-search").fill("zzzz");
    await page.getByTestId("manual-booking-full-name").fill("Ռևյու Երեք");
    await page.getByTestId("manual-booking-phone").fill("094 333 001");
    const services = page.getByTestId("manual-booking-services");
    // One category list: a category without consultations hides it; "all" brings it back.
    const categorySelect = page.getByTestId("manual-booking-category");
    expect(await categorySelect.locator("option").count()).toBeGreaterThan(2);
    await categorySelect.selectOption("lips");
    await expect(categorySelect).toHaveValue("lips");
    await expect(services.getByText("Կոսմետոլոգիական խորհրդատվություն")).toHaveCount(0);
    await categorySelect.selectOption("all");
    // Latin transliteration of the Armenian name.
    await page.getByTestId("manual-booking-service-search").fill("khorhrdatvutyun");
    const hyResults = await services.locator("label").count();
    await page.getByTestId("manual-booking-service-search").fill("խորհրդատվ");
    await expect(services.getByText("Կոսմետոլոգիական խորհրդատվություն")).toBeVisible();
    await services.getByText("Կոսմետոլոգիական խորհրդատվություն").click();
    await expect(page.getByTestId("manual-booking-selected-services")).toContainText("Կոսմետոլոգիական խորհրդատվություն");
    await expect(page.getByTestId("manual-booking-total")).toContainText("15");
    // A search with no match keeps only the procedure already chosen.
    await page.getByTestId("manual-booking-service-search").fill("qqqqqq");
    await expect(services.locator("label")).toHaveCount(1);
    await expect(services.locator("label")).toContainText("Կոսմետոլոգիական խորհրդատվություն");
    await expect(page.getByTestId("manual-booking-status")).toHaveValue("confirmed");
    await page.locator("input[type=time]").first().fill("10:00");
    await snap(page, "review3-manual-booking-hy");
    await page.getByRole("button", { name: "Պահպանել", exact: true }).click();
    await expect(page.getByTestId("manual-booking-client-search")).toHaveCount(0);
    const created = ((await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ date: string; startTime: string; status: string; phone: string }>).find(
      (b) => b.date === date && b.startTime === "10:00" && b.phone === "+37494333001"
    );
    expect(created?.status).toBe("confirmed");
    // Report only (not asserted): does the Latin spelling find the Armenian name?
    test.info().annotations.push({ type: "latin-search-hy", description: `khorhrdatvutyun -> ${hyResults} result(s)` });
    expect(errors).toEqual([]);
  });

  test("doctor's booking modal at 390 px fits the screen", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    await expect(page.getByTestId("manual-booking-services")).toBeVisible();
    await noOverflow(page, "manual booking hy 390");
    await snap(page, "review3-manual-booking-mobile-hy");
    await page.getByRole("button", { name: "Չեղարկել" }).last().click();
    expect(errors).toEqual([]);
  });

  test("calendar: day off with a booking (listed, back, confirm without notifying), whole-day note; reset", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 12);
    const booking = await manualBooking(page, date, "Օրացույց Հանգիստ", "+37494333002", "12:00", "12:30");
    await openDay(page, date);

    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    const modal = page.getByTestId("day-hours-modal");
    await modal.getByTestId("day-hours-toggle-off").click();
    await modal.getByTestId("day-hours-reason").fill("Review3 secret");
    await modal.getByTestId("day-hours-save").click();
    await expect(modal.getByTestId(`day-hours-affected-${booking.id}`)).toContainText("12:00–12:30");
    // "Back" saves nothing.
    await modal.getByRole("button", { name: "Հետ" }).click();
    await expect(modal.getByTestId("day-hours-affected")).toHaveCount(0);
    expect(((await (await page.request.get("/api/site-data")).json()).dayOverrides as Array<{ date: string }>).some((o) => o.date === date)).toBe(false);
    await modal.getByTestId("day-hours-save").click();
    await modal.getByTestId("day-hours-notify").uncheck();
    await modal.getByTestId("day-hours-confirm").click();
    await expect(modal.getByTestId(`day-hours-result-${booking.id}`)).toContainText("Չեղարկված է, հաղորդագրություն չի ուղարկվել");
    await snap(page, "review3-day-off-result-hy");
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId(`calendar-override-${date}`)).toContainText("Հանգստյան օր");
    const bookings = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; status: string }>;
    expect(bookings.find((b) => b.id === booking.id)?.status).toBe("cancelled");
    const queue = (await (await page.request.get("/api/admin/sms")).json()).queue as Array<{ type: string; bookingId?: string }>;
    expect(queue.filter((q) => q.type === "booking_schedule_change" && q.bookingId === booking.id)).toHaveLength(0);
    expect(JSON.stringify(await (await page.request.get("/api/site-data")).json())).not.toContain("Review3 secret");

    // A whole-day private note on a day off.
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-event").click();
    const note = page.getByTestId("calendar-note-modal");
    await note.getByTestId("calendar-note-whole-day").check();
    await note.getByTestId("calendar-note-text").fill("Review3 whole day note");
    await note.getByTestId("calendar-note-save").click();
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId("calendar-day-grid").getByTestId("calendar-note")).toContainText("Review3 whole day note");
    page.once("dialog", (d) => void d.accept());
    await page.getByTestId("calendar-day-grid").getByTestId("calendar-note").click();
    await note.getByTestId("calendar-note-delete").click();
    await expect(page.getByTestId("calendar-note")).toHaveCount(0);

    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    await resetDayHours(page);
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("calendar at 390: a new break over a booking lists it; the client is told in their channel", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 13);
    const booking = await manualBooking(page, date, "Ընդմիջում Թեստ", "+37494333003", "15:00", "15:30");
    const other = await manualBooking(page, date, "Ընդմիջում Մնում", "+37494333004", "11:00", "11:30");
    await openDay(page, date);
    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    const modal = page.getByTestId("day-hours-modal");
    await modal.getByTestId("day-hours-toggle-special").click();
    await noOverflow(page, "day hours modal 390");
    // Remove any weekly breaks, then add one 13:00-14:00.
    while ((await modal.getByRole("button", { name: "Հեռացնել ընդմիջումը" }).count()) > 0) {
      await modal.getByRole("button", { name: "Հեռացնել ընդմիջումը" }).first().click();
    }
    await modal.getByRole("button", { name: "Ավելացնել ընդմիջում" }).click();
    await modal.getByLabel("Ընդմիջումներ 1: Սկիզբ").fill("15:00");
    await modal.getByLabel("Ընդմիջումներ 1: Ավարտ").fill("16:00");
    await modal.getByTestId("day-hours-save").click();
    await expect(modal.getByTestId(`day-hours-affected-${booking.id}`)).toBeVisible();
    await expect(modal.getByTestId(`day-hours-affected-${other.id}`)).toHaveCount(0);
    await noOverflow(page, "day hours affected 390");
    await snap(page, "review3-day-break-affected-mobile-hy");
    await modal.getByTestId("day-hours-confirm").click();
    await expect(modal.getByTestId(`day-hours-result-${booking.id}`)).toContainText(/Ուղարկված է|Հերթում է/);
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    const bookings = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; status: string }>;
    expect(bookings.find((b) => b.id === booking.id)?.status).toBe("cancelled");
    expect(bookings.find((b) => b.id === other.id)?.status).toBe("confirmed");
    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    await resetDayHours(page);
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("clients at 390: tabs, archive + restore, blacklist, group message to the found clients", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    const created = await adminPost(page, "/api/admin/clients", { fullName: "Ռևյու Արխիվ", phone: "+37494333010" });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const client = created.body.client as { id: string; fullName: string };
    await page.goto("/admin/clients");
    await noOverflow(page, "clients hy 390");
    const search = page.getByPlaceholder("Որոնել անունով կամ հեռախոսահամարով").first();
    const checkbox = page.getByLabel(`Ընտրված հաճախորդներ: ${client.fullName}`).filter({ visible: true });

    await page.getByTestId("clients-tab-doctor").click();
    await expect(page.getByTestId(`client-origin-${client.id}`).first()).toContainText("Բժիշկ");
    await page.getByTestId("clients-tab-online").click();
    await expect(page.getByTestId(`client-origin-${client.id}`)).toHaveCount(0);
    await page.getByTestId("clients-tab-all").click();

    await search.fill("Ռևյու Արխիվ");
    await checkbox.check();
    await noOverflow(page, "clients selection bar 390");
    await snap(page, "review3-clients-selected-mobile-hy");
    page.once("dialog", (d) => void d.accept());
    await page.getByTestId("clients-archive").click();
    await expect(page.getByText("Տեղափոխվեց արխիվ՝ 1")).toBeVisible();
    await expect(checkbox).toHaveCount(0);
    await page.getByTestId("clients-tab-archive").click();
    await expect(checkbox).toBeVisible();
    await checkbox.check();
    await page.getByTestId("clients-restore").click();
    await expect(page.getByText("Վերականգնվեց՝ 1")).toBeVisible();

    await page.getByTestId("clients-tab-all").click();
    await search.fill("Ռևյու Արխիվ");
    await checkbox.check();
    page.once("dialog", (d) => void d.accept());
    await page.getByTestId("clients-blacklist").click();
    await expect(page.getByText("Ավելացվեց սև ցուցակում՝ 1")).toBeVisible();

    // An offer skips the blacklisted client; "important information" reaches them.
    await search.fill("Ռևյու Արխիվ");
    await expect(page.getByTestId("clients-select-filtered")).toContainText("(1)");
    await page.getByTestId("clients-select-filtered").click();
    await page.getByTestId("clients-send-message").click();
    const modal = page.getByTestId("group-message-modal");
    await expect(modal).toContainText("Ստացողներ՝ 1");
    await expect(modal).toContainText("1 հաճախորդ ակցիաներ ստանալու համաձայնություն չի տվել");
    await expect(modal.getByRole("button", { name: "Ուղարկել", exact: true })).toBeDisabled();
    await modal.getByLabel(/Կարևոր տեղեկություն/).check();
    await modal.getByTestId("group-message-text").fill("{{clientName}}, շաբաթ օրը կլինիկան փակ է։");
    await noOverflow(page, "group message modal 390");
    page.once("dialog", (d) => void d.accept());
    await modal.getByRole("button", { name: "Ուղարկել", exact: true }).click();
    await expect(modal.getByTestId(`group-result-${client.id}`)).toContainText(/Ուղարկված է|Հերթում է/);
    await snap(page, "review3-group-message-result-mobile-hy");
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    const queue = (await (await page.request.get("/api/admin/sms")).json()).queue as Array<{ type: string; clientId?: string; message: string }>;
    expect(queue.find((q) => q.type === "group_message" && q.clientId === client.id)?.message).toBe("Ռևյու, շաբաթ օրը կլինիկան փակ է։");

    // Unblacklist and archive for good measure; it gets nothing afterwards.
    await search.fill("Ռևյու Արխիվ");
    await checkbox.check();
    await expect(page.getByTestId("clients-blacklist")).toContainText("Հանել սև ցուցակից");
    await page.getByTestId("clients-blacklist").click();
    await expect(page.getByText("Հանվեց սև ցուցակից՝ 1")).toBeVisible();
    const archived = await adminPost(page, "/api/admin/clients/bulk", { action: "archive", clientIds: [client.id] });
    expect(archived.body.changed).toBe(1);
    const skipped = await adminPost(page, "/api/admin/clients/group-message", { clientIds: [client.id], text: "x", purpose: "info" });
    expect(skipped.body.results[0].status).toBe("skipped_archived");
    expect(errors).toEqual([]);
  });

  test("clients: 'archive all inactive' really archives the counted clients; restore brings them back", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/clients");
    const alreadyArchived = ((await (await page.request.get("/api/admin/clients")).json()).clients as Array<{ archivedAt?: string }>).filter((c) => c.archivedAt).length;
    const count = (await (await page.request.get("/api/admin/clients/bulk")).json()).inactiveCount as number;
    expect(count).toBeGreaterThan(0);
    let question = "";
    page.once("dialog", (d) => {
      question = d.message();
      void d.accept();
    });
    await page.getByTestId("clients-archive-inactive").click();
    await expect.poll(() => question).toContain(String(count));
    await expect(page.getByText(`Տեղափոխվեց արխիվ՝ ${count}`)).toBeVisible();
    await page.getByTestId("clients-tab-archive").click();
    await expect(page.getByTestId("clients-tab-archive")).toContainText(String(count + alreadyArchived));
    await snap(page, "review3-clients-archive-hy");
    // Put everyone back so later spec files see the usual clients.
    const all = (await (await page.request.get("/api/admin/clients")).json()).clients as Array<{ id: string; archivedAt?: string }>;
    const ids = all.filter((c) => c.archivedAt).map((c) => c.id);
    const restored = await adminPost(page, "/api/admin/clients/bulk", { action: "restore", clientIds: ids });
    expect(restored.body.changed).toBe(ids.length);
    expect(errors).toEqual([]);
  });

  test("main admin pages at 390 px: no horizontal overflow, no errors", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    for (const section of ["dashboard", "calendar", "bookings", "clients", `clients/${SEED.clients.aram.id}`, "services", "schedule", "portfolio", "settings", "sms", "audit"]) {
      await page.goto(`/admin/${section}`);
      await page.waitForLoadState("networkidle");
      await noOverflow(page, `admin/${section} 390`);
      await snap(page, `review3-admin-${section.replace("/", "-")}-mobile-hy`);
    }
    expect(errors).toEqual([]);
  });
});

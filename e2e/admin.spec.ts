import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors, openDayPanel } from "./helpers";
import { SEED, nextWeekday } from "./seed.mjs";

const row = (page: Page, bookingId: string) => page.getByTestId(`booking-row-${bookingId}`);

test.describe("admin", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "ru");
  });

  test("login: wrong password is refused, the right one opens the dashboard", async ({ page }) => {
    await page.goto("/admin/calendar");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.locator("input[type=password]").fill("wrong-password");
    await page.locator("button[type=submit]").click();
    await expect(page.getByText("Неверный пароль")).toBeVisible();
    await loginAsAdmin(page);
    await expect(page.getByRole("heading", { name: "Панель" }).first()).toBeVisible();
  });

  test("an expired session on any admin page leads back to the login page", async ({ page, context }) => {
    await loginAsAdmin(page);
    await context.clearCookies();
    for (const section of ["clients", "bookings", "sms"]) {
      await page.goto(`/admin/${section}`);
      await expect(page).toHaveURL(/\/admin\/login/);
    }
  });

  test("confirm, cancel and mark a past visit as no-show", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/bookings");

    // Confirm the pending request.
    await page.getByTestId(`pending-request-${SEED.bookings.pending}`).getByTestId("pending-confirm").click();
    await expect(page.getByTestId(`pending-request-${SEED.bookings.pending}`)).toHaveCount(0);
    // The search looks in every week, not only in this one.
    const search = page.getByPlaceholder("Искать по имени или телефону");
    await search.fill(SEED.clients.aram.phone);
    const pending = row(page, SEED.bookings.pending);
    await expect(pending.getByText("Подтверждено")).toBeVisible();
    // No-show is not offered for a future visit.
    await expect(pending.getByTestId("booking-action-no-show")).toHaveCount(0);

    // Cancel a confirmed booking.
    await search.fill("мария");
    const toCancel = row(page, SEED.bookings.toCancel);
    await toCancel.getByRole("button", { name: "Отменить" }).click();
    // A cancelled booking leaves the Bookings page, even in the search.
    await expect(toCancel).toHaveCount(0);
    const afterCancel = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; status: string }>;
    expect(afterCancel.find((booking) => booking.id === SEED.bookings.toCancel)?.status).toBe("cancelled");

    // The past booking was auto-completed at start; the client did not come.
    await search.fill("077 000 111");
    const past = row(page, SEED.bookings.past);
    await expect(past.getByText("Завершено")).toBeVisible();
    await past.getByTestId("booking-action-no-show").click();
    await expect(past.getByText("Не пришёл").first()).toBeVisible();
    await snap(page, "admin-bookings-after-actions-ru");

    // visitsCount went back down: the client has no visits left.
    const clientResponse = await page.request.get(`/api/admin/clients/${SEED.clients.anna.id}`);
    const client = (await clientResponse.json()).client;
    expect(client.visitsCount ?? 0).toBe(0);

    // A finished visit: one click takes it out of the calendar, it stays in Bookings and can be put back.
    await past.getByRole("button", { name: "Пришёл" }).click();
    await expect(past.getByText("Завершено")).toBeVisible();
    await past.getByTestId(`booking-open-${SEED.bookings.past}`).click();
    await page.getByTestId("booking-remove-from-calendar").click();
    await expect(page.getByTestId("booking-remove-from-calendar")).toHaveCount(0);
    await expect(past).toBeVisible();
    await past.getByTestId(`booking-open-${SEED.bookings.past}`).click();
    await page.getByTestId("booking-restore-to-calendar").click();
    await expect(page.getByTestId("booking-restore-to-calendar")).toHaveCount(0);
    await past.getByTestId("booking-action-no-show").click();
    await expect(past.getByText("Не пришёл").first()).toBeVisible();

    // Without a search: who is waiting, then this week's bookings; no filters.
    await search.fill("");
    await expect(page.getByTestId("bookings-list-week")).toContainText("Подтверждённые записи на эту неделю");
    // Only confirmed bookings in the week list: no cancelled, finished or no-show ones.
    for (const other of ["Отменено", "Завершено", "Не пришёл", "Ожидает"]) {
      await expect(page.getByTestId("bookings-list-week")).not.toContainText(other);
    }
    await expect(page.locator("main select")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("calendar: day, week and month views with the period summary", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");

    await page.getByTestId("calendar-view-week").click();
    await expect(page.getByTestId("calendar-week-grid")).toBeVisible();
    await expect(page.getByTestId("calendar-summary")).toBeVisible();

    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId("calendar-day-grid")).toBeVisible();

    await page.getByTestId("calendar-view-month").click();
    await expect(page.getByTestId("calendar-week-grid")).toHaveCount(0);
    await expect(page.getByTestId("calendar-summary")).toBeVisible();

    // The choice is remembered.
    await page.reload();
    await expect(page.getByTestId("calendar-view-month")).toHaveAttribute("aria-pressed", "true");
  });

  test("calendar: the doctor's Google Calendar events block time and stay private", async ({ page }) => {
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 2);
    await page.goto("/admin/calendar");
    await page.getByTestId("calendar-view-week").click();
    const column = page.getByTestId(`calendar-column-${date}`);
    if (!(await column.isVisible())) {
      await page.getByRole("button", { name: "Вперёд" }).click();
    }
    await expect(column.getByTestId("calendar-google-event")).toContainText("E2E Google event");
    await expect(page.getByTestId(`free-slot-${date}-13:00`)).toHaveCount(0);
    await expect(page.getByTestId("google-sync-status")).toContainText("не подключён");

    // Not offered to clients, and the title never reaches the public site.
    const site = await page.request.get("/api/site-data");
    expect(JSON.stringify(await site.json())).not.toContain("E2E Google event");
  });

  test("manual booking from a free slot with client search", async ({ page }) => {
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 2);
    await page.goto("/admin/calendar");
    await page.getByTestId("calendar-view-week").click();

    // Navigate to the week containing the seeded date if needed.
    const slot = page.getByTestId(`free-slot-${date}-17:00`);
    if (!(await slot.isVisible())) {
      await page.getByRole("button", { name: "Вперёд" }).click();
    }
    await slot.click();
    // "Add" asks first: client booking or personal event.
    await expect(page.getByTestId("add-choice-modal")).toContainText("17:00");
    await page.getByTestId("add-choice-booking").click();

    // Russian spelling finds the Armenian name (transliteration).
    await page.getByTestId("manual-booking-client-search").fill("хачатрян");
    const suggestion = page.getByRole("option").filter({ hasText: SEED.clients.aram.fullName });
    await expect(suggestion).toBeVisible();
    await snap(page, "admin-manual-booking-search-ru");
    await suggestion.click();
    await expect(page.getByTestId("manual-booking-selected-client")).toContainText(
      SEED.clients.aram.fullName
    );

    // Date and time come from the clicked slot.
    await expect(page.locator("input[type=date]").last()).toHaveValue(date);
    await expect(page.locator("input[type=time]").first()).toHaveValue("17:00");

    // Procedure picker: category list and search (Latin finds the Russian name).
    const services = page.getByTestId("manual-booking-services");
    await page.getByTestId("manual-booking-category").selectOption("lips");
    await expect(services.getByText("Консультация косметолога")).toHaveCount(0);
    await page.getByTestId("manual-booking-category").selectOption("all");
    await page.getByTestId("manual-booking-service-search").fill("konsultacia");
    await services.getByText("Консультация косметолога").click();
    await expect(page.getByTestId("manual-booking-selected-services")).toContainText("Консультация косметолога");
    // The doctor's booking is confirmed by default.
    await expect(page.getByTestId("manual-booking-status")).toHaveValue("confirmed");
    await page.getByRole("button", { name: "Сохранить" }).click();
    await expect(page.getByTestId("calendar-week-grid").getByText("17:00–17:30")).toBeVisible();
    const created = ((await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{
      date: string;
      startTime: string;
      status: string;
    }>).find((item) => item.date === date && item.startTime === "17:00");
    expect(created?.status).toBe("confirmed");

    // Typing an existing phone picks that client instead of creating a new one.
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    await page.getByTestId("manual-booking-client-search").fill("zzzz");
    await expect(page.getByText("Клиент не найден")).toBeVisible();
    await page.getByTestId("manual-booking-phone").fill("099 111 222");
    await expect(page.getByTestId("manual-booking-phone-match")).toBeVisible();
    await expect(page.getByTestId("manual-booking-selected-client")).toContainText(
      SEED.clients.maria.fullName
    );

    // No duplicates: still exactly one client per phone number.
    const clients: Array<{ normalizedPhone: string }> = (
      await (await page.request.get("/api/admin/clients")).json()
    ).clients;
    for (const seeded of Object.values(SEED.clients)) {
      expect(clients.filter((item) => item.normalizedPhone === seeded.phone)).toHaveLength(1);
    }
  });

  test("portfolio: add a photo, replace it, it shows on the site, then delete", async ({
    page
  }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const fileInput = page.getByTestId("portfolio-single-file");
    const preview = page.getByTestId("portfolio-draft-preview");
    const loaded = async () =>
      preview.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0);

    // Add.
    await fileInput.setInputFiles(path.join(__dirname, "fixtures", "photo-a.png"));
    await expect.poll(loaded).toBe(true);
    for (const input of await page.locator("form input:not([type])").all()) {
      if (!(await input.inputValue())) await input.fill("E2E photo");
    }
    // Who is in the picture must be said (here: no client).
    await page.getByTestId("portfolio-subject").selectOption("no_client");
    await page.getByRole("button", { name: "Сохранить фото" }).click();
    const card = page.locator("article").filter({ hasText: "E2E photo" });
    await expect(card).toHaveCount(1);
    const firstUrl = await card.locator("img").getAttribute("src");

    // Replace: edit, upload another file, save.
    await card.getByRole("button", { name: "Редактировать" }).click();
    await fileInput.setInputFiles(path.join(__dirname, "fixtures", "photo-b.png"));
    await expect.poll(async () => preview.getAttribute("src")).not.toBe(firstUrl);
    await expect.poll(loaded).toBe(true);
    await page.getByRole("button", { name: "Сохранить фото" }).click();
    const img = card.locator("img");
    await expect.poll(async () => img.getAttribute("src")).not.toBe(firstUrl);
    // The replaced photo really loads (this was the "brown square" bug).
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await snap(page, "admin-portfolio-replaced-ru");

    // It is on the landing page too.
    const newUrl = (await img.getAttribute("src")) ?? "";
    const site = await page.request.get("/api/site-data");
    expect(JSON.stringify(await site.json())).toContain(newUrl);
    expect((await page.request.get(newUrl)).status()).toBe(200);

    // Delete (after the confirmation).
    page.once("dialog", (dialog) => void dialog.accept());
    await card.getByRole("button", { name: "Удалить" }).click();
    await expect(page.locator("article").filter({ hasText: "E2E photo" })).toHaveCount(0);
  });

  test("portfolio: bulk upload, filters, quick edit, reorder and bulk delete", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    const before = await cards.count();

    // Bulk: who is in the photos, a category, two files at once.
    await page.getByTestId("portfolio-bulk-subject").selectOption("no_client");
    await page.getByTestId("portfolio-bulk").locator("select").nth(1).selectOption("ultraformer");
    await page.getByTestId("portfolio-bulk-files").setInputFiles([
      path.join(__dirname, "fixtures", "photo-a.png"),
      path.join(__dirname, "fixtures", "photo-b.png")
    ]);
    await expect(page.getByText("Добавлено фото: 2")).toBeVisible();
    await expect(cards).toHaveCount(before + 2);

    // The category filter shows just the two new ones.
    await page.getByTestId("portfolio-filter-category").selectOption("ultraformer");
    await expect(cards).toHaveCount(2);
    await expect(page.getByTestId("portfolio-count")).toContainText("Показано 2");

    // Select both and hide them: they are listed under "hidden".
    await page.getByRole("button", { name: "Выбрать показанные" }).click();
    await expect(page.getByTestId("portfolio-selected-count")).toContainText("2");
    await page.getByRole("button", { name: "Скрыть с сайта" }).click();
    await page.getByTestId("portfolio-filter-visibility").selectOption("hidden");
    await expect(cards).toHaveCount(2);

    // Quick edit of the second caption, then move it forward.
    await cards.nth(1).getByRole("button", { name: "Быстрая правка" }).click();
    const quick = page.getByTestId("portfolio-quick-edit");
    await quick.locator("input").nth(0).fill("Быстрая подпись");
    await quick.locator("input").nth(1).fill("Быстрая подпись");
    await quick.locator("input").nth(2).fill("Quick caption");
    await quick.getByRole("button", { name: "Сохранить" }).click();
    await expect(cards.nth(1)).toContainText("Быстрая подпись");
    await cards.nth(1).getByRole("button", { name: "Переместить вперёд" }).click();
    await expect(cards.first()).toContainText("Быстрая подпись");
    await snap(page, "admin-portfolio-filters-ru");

    // Bulk delete both, after the confirmation.
    await page.getByRole("button", { name: "Выбрать показанные" }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Удалить выбранные" }).click();
    await expect(cards).toHaveCount(0);
    await page.getByRole("button", { name: "Сбросить фильтры" }).click();
    await expect(cards).toHaveCount(before);
  });
});

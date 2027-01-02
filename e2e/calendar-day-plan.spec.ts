import { expect, type Page, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors, openDayPanel, resetDayHours } from "./helpers";
import { nextWeekday } from "./seed.mjs";

/** Day view of `date`: week view, forward week by week, then the day's header. */
async function openDay(page: Page, date: string) {
  await page.goto("/admin/calendar");
  // Phones switch to the day view right after loading; click until the week view sticks.
  const weekButton = page.getByTestId("calendar-view-week");
  await expect(async () => {
    await weekButton.click();
    await expect(weekButton).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  const header = page.getByTestId(`calendar-day-header-${date}`);
  for (let step = 0; step < 4 && !(await header.isVisible()); step += 1) {
    await page.getByRole("button", { name: "Հաջորդը" }).click();
    await header.waitFor({ state: "visible", timeout: 2000 }).catch(() => undefined);
  }
  // A tap on the day opens its settings; the Day view then shows that day.
  await header.click();
  await page.getByTestId("day-hours-cancel").click();
  await page.getByTestId("calendar-view-day").click();
  await expect(page.getByTestId("calendar-day-grid")).toBeVisible();
  await expect(page.getByTestId(`calendar-column-${date}`)).toBeVisible();
}

test.describe("calendar: day hours and private notes (as the doctor, Armenian)", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "hy");
  });

  test("shorter hours on one day: the booking that no longer fits is listed, then cancelled and the client told", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    // A day no other test uses.
    const date = nextWeekday(new Date(), 9);
    // Its own new client, so the seeded clients' history stays as other tests expect.
    const client = { fullName: "Գայանե Օրացույցյան", phone: "+37494777888" };
    const created = await page.evaluate(
      async ({ date, client }) => {
        const response = await fetch("/api/admin/bookings/manual", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: client.fullName,
            phone: client.phone,
            selectedServiceIds: ["consultation-primary"],
            date,
            startTime: "16:00",
            endTime: "16:30",
            status: "confirmed"
          })
        });
        return response.json();
      },
      { date, client }
    );
    const bookingId = created.booking.id as string;

    await openDay(page, date);

    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    const modal = page.getByTestId("day-hours-modal");
    await expect(modal).toContainText("Ըստ շաբաթական գրաֆիկի");
    await modal.getByTestId("day-hours-toggle-special").click();
    await modal.getByTestId("day-hours-end").fill("15:00");
    await modal.getByTestId("day-hours-reason").fill("E2E private day reason");
    await modal.getByTestId("day-hours-save").click();

    // Nothing saved yet: the booking is listed for confirmation.
    await expect(modal.getByTestId("day-hours-affected")).toBeVisible();
    await expect(modal.getByTestId(`day-hours-affected-${bookingId}`)).toContainText("16:00–16:30");
    await expect(modal.getByTestId("day-hours-notify")).toBeChecked();
    await snap(page, "calendar-day-hours-affected-hy");
    await modal.getByTestId("day-hours-confirm").click();

    await expect(modal.getByTestId(`day-hours-result-${bookingId}`)).toContainText(/Ուղարկված է|Հերթում է/); // queued at night (quiet hours)
    await modal.getByRole("button", { name: "Փակել" }).last().click();
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId(`calendar-override-${date}`)).toContainText("10:00–15:00");
    await expect(page.getByTestId(`free-slot-${date}-15:00`)).toHaveCount(0);

    const bookings = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; status: string }>;
    expect(bookings.find((item) => item.id === bookingId)?.status).toBe("cancelled");
    const queue = (await (await page.request.get("/api/admin/sms")).json()) as { queue?: Array<{ type: string; bookingId?: string; message: string }> };
    const message = queue.queue?.find((item) => item.type === "booking_schedule_change" && item.bookingId === bookingId);
    expect(message?.message).toContain("չեղարկվել է");

    // The site knows the new hours but never the reason.
    const site = await (await page.request.get("/api/site-data")).json();
    expect(site.dayOverrides).toContainEqual(expect.objectContaining({ date, enabled: true, endTime: "15:00" }));
    expect(JSON.stringify(site)).not.toContain("E2E private day reason");

    // Back to the weekly schedule.
    await openDayPanel(page);
    await page.getByTestId("calendar-day-hours").click();
    await resetDayHours(page);
    await page.getByTestId("calendar-view-day").click();
    await expect(page.getByTestId(`calendar-override-${date}`)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("a private note: added for a time, shown only in the calendar, edited and deleted; works at phone width", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 9);
    await openDay(page, date);

    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-event").click();
    const modal = page.getByTestId("calendar-note-modal");
    await expect(modal).toContainText("Նշված ժամը փակվում է գրանցման համար");
    // Aren's order (Jan 2027): the note first, then the date, then the time; the note field has the cursor.
    await expect(modal.getByTestId("calendar-note-text")).toBeFocused();
    const top = async (selector: string) => (await modal.locator(selector).boundingBox())!.y;
    const textTop = await top('[data-testid="calendar-note-text"]');
    const dateTop = await top('input[type="date"]');
    await modal.getByTestId("calendar-note-whole-day").uncheck();
    expect(textTop).toBeLessThan(dateTop);
    expect(dateTop).toBeLessThan(await top('[data-testid="calendar-note-start"]'));
    await modal.getByTestId("calendar-note-start").fill("12:00");
    await modal.getByTestId("calendar-note-end").fill("12:30");
    await modal.getByTestId("calendar-note-text").fill("E2E private note");
    await modal.getByTestId("calendar-note-save").click();

    await page.getByTestId("calendar-view-day").click();
    const note = page.getByTestId("calendar-day-grid").getByTestId("calendar-note");
    await expect(note).toContainText("E2E private note");
    // A personal event with a time closes it for bookings (Jan 2027); the next half hour stays free.
    await expect(page.getByTestId(`free-slot-${date}-12:00`)).toHaveCount(0);
    await expect(page.getByTestId(`free-slot-${date}-12:30`)).toBeVisible();
    await snap(page, "calendar-private-note-mobile-hy");
    const site = await (await page.request.get("/api/site-data")).json();
    expect(JSON.stringify(site)).not.toContain("E2E private note");

    await note.click();
    await modal.getByTestId("calendar-note-text").fill("E2E note edited");
    await modal.getByTestId("calendar-note-save").click();
    await expect(note).toContainText("E2E note edited");

    page.once("dialog", (dialog) => void dialog.accept());
    await note.click();
    await modal.getByTestId("calendar-note-delete").click();
    await expect(page.getByTestId("calendar-note")).toHaveCount(0);
    // Deleted: the time is free again.
    await expect(page.getByTestId(`free-slot-${date}-12:00`)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("tapping a free time first asks: client booking or personal event; each opens its own window", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 12);
    await openDay(page, date);

    const slot = page.getByTestId(`free-slot-${date}-12:00`);
    await slot.click();
    const choice = page.getByTestId("add-choice-modal");
    await expect(choice).toContainText("Ի՞նչ ավելացնել");
    await expect(choice).toContainText("12:00");

    // Personal event: the private-note window, at the tapped time (not a whole-day note).
    await choice.getByTestId("add-choice-event").click();
    await expect(choice).toHaveCount(0);
    const note = page.getByTestId("calendar-note-modal");
    await expect(note.getByTestId("calendar-note-whole-day")).not.toBeChecked();
    await expect(note.getByTestId("calendar-note-start")).toHaveValue("12:00");
    await note.getByRole("button", { name: "Փակել" }).click();

    // Client booking: the booking window with that time filled in.
    await slot.click();
    await page.getByTestId("add-choice-booking").click();
    await expect(page.getByTestId("manual-booking-services")).toBeVisible();
    await expect(page.locator("input[type=time]").first()).toHaveValue("12:00");
    expect(errors).toEqual([]);
  });
});

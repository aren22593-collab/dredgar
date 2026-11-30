import { expect, test } from "@playwright/test";
import { chooseBookingDate, goToDetails, presetLanguage, snap, startBooking, trackPageErrors } from "./helpers";
import { clinicDate, nextWeekday } from "./seed.mjs";

const service = "consultation-primary";

const bookingBody = (date: string, startTime: string, endTime: string, phone: string) => ({
  firstName: "Test",
  lastName: "Client",
  phone,
  selectedServiceIds: [service],
  selectedSlot: { date, startTime, endTime },
  comment: "",
  dataConsent: true
});

test.describe("public booking", () => {
  test("a client books a free slot on the booking page", async ({ page, context }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    const date = nextWeekday(new Date(), 2);

    // "Book" on the home page opens the booking page.
    await page.goto("/");
    await page.getByTestId("hero-book").click();
    await expect(page).toHaveURL(/\/book$/);
    // One page: the client's day in the top calendar, the treatment, then the form.
    await startBooking(page, [service], date);
    await expect(page.getByTestId("book-preferred")).not.toBeEmpty();
    // The form's calendar opens on the same day; the first suggestion is that day.
    await expect(page.getByTestId("booking-date-" + date)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("booking-suggestion-0")).toContainText("Выбранный день");
    // 11:00 is taken by the seeded pending booking, 12:00 is free.
    await expect(page.getByTestId("booking-slot-11:00")).toHaveCount(0);
    await page.getByTestId("booking-slot-12:00").click();
    await goToDetails(page);
    await page.getByTestId("booking-first-name").fill("Սոնա");
    await page.getByTestId("booking-last-name").fill("Test");
    await page.getByTestId("booking-phone").fill("055 123 456");

    // Without the consent to data processing the request is not sent.
    await page.getByTestId("booking-submit").click();
    await expect(page.getByText("Чтобы записаться, нужно согласие на обработку данных.")).toBeVisible();
    await expect(page.getByTestId("booking-success")).toHaveCount(0);

    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-marketing-consent").check();
    await page.getByTestId("booking-submit").click();

    await expect(page.getByTestId("booking-success")).toBeVisible();
    await snap(page, "landing-booking-success-ru");
    expect(errors).toEqual([]);
  });

  test("the API refuses a booking without consent; the privacy policy is linked and translated", async ({
    page,
    request
  }) => {
    const date = nextWeekday(new Date(), 3);
    const { dataConsent: _omitted, ...withoutConsent } = bookingBody(date, "17:00", "17:30", "+37455000009");
    void _omitted;
    const refused = await request.post("/api/booking", { data: withoutConsent });
    expect(refused.status()).toBe(400);
    expect((await refused.json()).code).toBe("consent_required");

    await page.goto("/about");
    await page.getByTestId("footer-privacy").click();
    await expect(page.getByTestId("privacy-policy")).toBeVisible();
    await expect(page.getByTestId("privacy-draft-notice")).toBeVisible();
    await page.getByRole("button", { name: "Русский" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Политика конфиденциальности");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy policy");
  });

  test("past dates and past times cannot be booked", async ({ page, request }) => {
    const yesterday = clinicDate(new Date(), -1);

    // The booking page does not even offer yesterday.
    await startBooking(page, [service]);
    await expect(page.getByTestId(`booking-date-${yesterday}`)).toHaveCount(0);

    // The server refuses it too.
    const response = await request.post("/api/booking", {
      data: bookingBody(yesterday, "12:00", "12:30", "+37455000001")
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).code).toBe("date_out_of_range");

    // Today's slots never start before now (+ the minimum notice).
    const today = clinicDate(new Date());
    const availability = await request.post("/api/availability", {
      data: { selectedServiceIds: [service], dateFrom: today, daysAhead: 1 }
    });
    expect(availability.ok()).toBeTruthy();
    const { slots } = (await availability.json()) as {
      slots: Array<{ date: string; startTime: string }>;
    };
    const nowInClinic = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Yerevan",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(new Date());
    for (const slot of slots.filter((item) => item.date === today)) {
      expect(slot.startTime > nowInClinic).toBeTruthy();
    }
  });

  test("two simultaneous bookings of one slot: one wins, the other gets 409", async ({
    request
  }) => {
    const date = nextWeekday(new Date(), 2);
    const [first, second] = await Promise.all([
      request.post("/api/booking", { data: bookingBody(date, "16:00", "16:30", "+37455000002") }),
      request.post("/api/booking", { data: bookingBody(date, "16:00", "16:30", "+37455000003") })
    ]);
    const statuses = [first.status(), second.status()].sort();
    expect(statuses).toEqual([201, 409]);
    const loser = first.status() === 409 ? first : second;
    expect(["slot_taken", "slot_unavailable"]).toContain((await loser.json()).code);
  });
});

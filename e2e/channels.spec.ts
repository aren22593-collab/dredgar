import { expect, test } from "@playwright/test";
import { goToDetails, loginAsAdmin, presetLanguage, snap, startBooking, trackPageErrors, openDayPanel } from "./helpers";
import { SEED, nextWeekday } from "./seed.mjs";

const phone = "+37455777888";

test.describe("preferred message channel", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "ru");
  });

  test("the form offers SMS and Telegram only; WhatsApp is written by hand from the client card", async ({
    page
  }) => {
    const errors = trackPageErrors(page);
    const date = nextWeekday(new Date(), 2);

    await startBooking(page, ["consultation-primary"], date);
    await page.getByTestId("booking-slot-14:00").click();
    await goToDetails(page);
    await page.getByTestId("booking-first-name").fill("Whats");
    await page.getByTestId("booking-last-name").fill("Client");
    await page.getByTestId("booking-middle-name").fill("Արմենի");
    await page.getByTestId("booking-phone").fill("055 777 888");

    const channel = page.getByTestId("booking-channel");
    await expect(channel).toContainText("Куда вам удобнее получать напоминания?");
    // SMS is preselected.
    await expect(page.getByTestId("booking-channel-sms")).toHaveAttribute("aria-checked", "true");
    // Automatic messages go only by SMS and Telegram (November 2026); Viber was removed earlier.
    await expect(page.getByTestId("booking-channel-whatsapp")).toHaveCount(0);
    await expect(page.getByTestId("booking-channel-viber")).toHaveCount(0);
    await page.getByTestId("booking-channel-telegram").click();
    await expect(page.getByTestId("booking-channel-telegram")).toHaveAttribute("aria-checked", "true");
    await snap(page, "landing-channel-choice-ru");
    await page.getByTestId("booking-consent").check();
    await page.getByTestId("booking-submit").click();
    await expect(page.getByTestId("booking-success")).toBeVisible();

    // Clients list: badge and channel filter.
    await loginAsAdmin(page);
    const clients: Array<{ id: string; normalizedPhone: string; preferredChannel?: string }> = (
      await (await page.request.get("/api/admin/clients")).json()
    ).clients;
    const client = clients.find((item) => item.normalizedPhone === phone);
    expect(client?.preferredChannel).toBe("telegram");

    await page.goto("/admin/clients");
    await page.getByTestId("clients-channel-filter").selectOption("telegram");
    await expect(page.getByTestId(`client-row-channel-${client!.id}`)).toContainText("Telegram");
    // Other channels are filtered out.
    await expect(page.getByTestId(`client-row-channel-${SEED.clients.maria.id}`)).toHaveCount(0);
    await snap(page, "admin-clients-channel-filter-ru");

    // Client card: channel badge and the manual "Write in WhatsApp" with a ready reminder.
    await page.goto(`/admin/clients/${client!.id}`);
    await expect(page.getByTestId("client-header-channel")).toContainText("Telegram");
    await page.getByTestId("client-whatsapp-write").click();
    const dialog = page.getByTestId("client-whatsapp-write-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("client-whatsapp-write-template-reminder")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("client-whatsapp-write-text")).toHaveValue(/14:00/);
    await expect(page.getByTestId("client-whatsapp-write-open")).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/37455777888\?text=/
    );
    await page.getByTestId("client-whatsapp-write-template-free").click();
    await page.getByTestId("client-whatsapp-write-text").fill("Тест");
    await expect(page.getByTestId("client-whatsapp-write-open")).toHaveAttribute(
      "href",
      `https://wa.me/37455777888?text=${encodeURIComponent("Тест")}`
    );
    await snap(page, "admin-client-whatsapp-write-ru");

    // Messages: WhatsApp is not an automatic channel.
    await page.goto("/admin/sms");
    await expect(page.getByTestId("sms-channel-status-whatsapp")).toContainText("Не подключён");
    expect(errors).toEqual([]);
  });

  test("the doctor changes a client's channel from the booking", async ({ page }) => {
    await loginAsAdmin(page);
    const date = nextWeekday(new Date(), 2);
    await page.goto("/admin/calendar");
    await page.getByTestId("calendar-view-week").click();
    const booking = page.getByTestId(`calendar-booking-${SEED.bookings.pending}`);
    if (!(await page.getByTestId(`calendar-column-${date}`).isVisible())) {
      await page.getByRole("button", { name: "Вперёд" }).click();
    }
    await booking.click();

    const drawer = page.getByTestId("booking-channel");
    await expect(page.getByTestId("booking-drawer-channel-sms")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("booking-drawer-channel-telegram").click();
    await expect(page.getByText("Канал сохранён")).toBeVisible();
    await expect(page.getByTestId("booking-drawer-channel-telegram")).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await expect(drawer).toBeVisible();

    const client = (
      await (await page.request.get(`/api/admin/clients/${SEED.clients.aram.id}`)).json()
    ).client;
    expect(client.preferredChannel).toBe("telegram");

    // Manual booking preselects the client's channel.
    await page.goto("/admin/calendar");
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    await page.getByTestId("manual-booking-client-search").fill("арам");
    await page.getByRole("option").filter({ hasText: SEED.clients.aram.fullName }).click();
    await expect(page.getByTestId("manual-channel-telegram")).toHaveAttribute("aria-checked", "true");
  });
});

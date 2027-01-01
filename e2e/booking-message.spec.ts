import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("bookings: message the client", () => {
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    test(`SMS / Telegram are sent by the app, WhatsApp opens with the text (${label})`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await presetLanguage(context, "ru");
      const errors = trackPageErrors(page);
      await loginAsAdmin(page);
      await page.goto("/admin/bookings");
      const id = SEED.bookings.pending;
      await page.getByPlaceholder("Искать по имени или телефону").fill(SEED.clients.aram.phone);
      await page.locator(`[data-testid="booking-message-${id}"]:visible`).first().click();

      const dialog = page.getByTestId("booking-message-dialog");
      await expect(dialog).toBeVisible();
      // The visit reminder is ready in the client's language.
      await expect(dialog.getByTestId("booking-message-text")).not.toHaveValue("");

      // WhatsApp: the doctor's WhatsApp opens with the text.
      await dialog.getByTestId("booking-message-channel-whatsapp").click();
      await expect(dialog.getByTestId("booking-message-whatsapp")).toHaveAttribute("href", /wa\.me\/37491123456\?text=/);
      await expect(dialog.getByTestId("booking-message-send")).toHaveCount(0);

      // SMS: sent by the app.
      await dialog.getByTestId("booking-message-channel-sms").click();
      const text = `Тест сообщения ${label}`;
      await dialog.getByTestId("booking-message-text").fill(text);
      await dialog.getByTestId("booking-message-send").click();
      await expect(dialog.getByTestId("booking-message-notice")).toBeVisible();
      await expect(dialog.getByTestId("booking-message-notice")).not.toContainText("Не удалось");

      const sms = await (await page.request.get("/api/admin/sms")).json();
      const all = [...(sms.queue ?? []), ...(sms.logs ?? [])] as Array<{ bookingId?: string; message: string; channel?: string }>;
      expect(all.some((item) => item.bookingId === id && item.message === text)).toBe(true);
      expect(errors).toEqual([]);
    });

    test(`the booking window asks SMS, WhatsApp or Telegram (${label})`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await presetLanguage(context, "ru");
      await loginAsAdmin(page);
      await page.goto("/admin/calendar");
      await page.getByTestId("calendar-view-week").click();
      const booking = page.getByTestId(`calendar-booking-${SEED.bookings.pending}`);
      await expect(page.locator('[data-testid^="calendar-column-"]').first()).toBeVisible();
      if (!(await booking.isVisible())) {
        await page.getByRole("button", { name: "Вперёд" }).click();
      }
      await booking.click();

      const button = page.getByTestId("booking-drawer-message");
      await expect(button).toHaveText("Написать клиенту");
      await expect(page.getByTestId("booking-whatsapp-write")).toHaveCount(0);
      await button.click();
      const dialog = page.getByTestId("booking-message-dialog");
      for (const channel of ["sms", "whatsapp", "telegram"]) {
        await expect(dialog.getByTestId(`booking-message-channel-${channel}`)).toBeInViewport();
      }
      await dialog.getByTestId("booking-message-channel-whatsapp").click();
      await expect(dialog.getByTestId("booking-message-whatsapp")).toHaveAttribute("href", /wa\.me\/37491123456\?text=/);
      await dialog.getByTestId("booking-message-channel-telegram").click();
      await expect(dialog.getByTestId("booking-message-send")).toBeInViewport();
      // Closing the message returns to the booking.
      await dialog.getByRole("button", { name: "Закрыть" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(button).toBeVisible();
    });
  }
});

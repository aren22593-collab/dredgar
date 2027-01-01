import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";

test.describe("message templates", () => {
  test("every message has three languages; the doctor edits one and restores the original", async ({
    page,
    context
  }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/sms");
    await page.getByRole("button", { name: "Шаблоны" }).click();

    const reminder = page.getByTestId("sms-template-booking_reminder");
    await expect(reminder.getByTestId("sms-template-booking_reminder-hy")).toBeVisible();
    await expect(reminder.getByTestId("sms-template-booking_reminder-ru")).toBeVisible();
    await expect(reminder.getByTestId("sms-template-booking_reminder-en")).toBeVisible();

    const id = "tmpl_booking_reminder_ru";
    const body = page.getByTestId(`sms-template-body-${id}`);
    const original = await body.inputValue();
    expect(original).toContain("https://dredgar.am/map");

    await body.fill("Напоминаем: {{date}} в {{time}}. Придёте?");
    await expect(page.getByTestId(`sms-template-size-${id}`)).toContainText("частей SMS: 1");
    await page.getByTestId("sms-template-booking_reminder-ru").getByRole("button", { name: "Сохранить" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Шаблоны" }).click();
    await expect(page.getByTestId(`sms-template-body-${id}`)).toHaveValue("Напоминаем: {{date}} в {{time}}. Придёте?");

    await page
      .getByTestId("sms-template-booking_reminder-ru")
      .getByRole("button", { name: "Вернуть исходный текст" })
      .click();
    await expect(page.getByTestId(`sms-template-body-${id}`)).toHaveValue(original);
    expect(errors).toEqual([]);
  });
});

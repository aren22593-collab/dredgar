import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors, openDayPanel } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("clients: rules, VIP and discounts", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "ru");
  });

  test("the doctor sets the VIP discount, marks a client VIP; the discount shows everywhere", async ({
    page
  }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);

    // Settings: VIP discount 20 % instead of the default 15 %.
    await page.goto("/admin/settings");
    await expect(page.getByTestId("client-rules")).toBeVisible();
    await expect(page.getByTestId("client-rules-activeDays")).toHaveValue("90");
    await page.getByTestId("client-rules-vipDiscountPercent").fill("20");
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();


    // Client card: VIP by hand, 5 % from the card -> the larger VIP discount wins.
    const maria = SEED.clients.maria;
    await page.goto(`/admin/clients/${maria.id}`);
    await page.getByRole("button", { name: "Редактировать клиента" }).click();
    await page.getByTestId("client-editor-vipMode").selectOption("on");
    await page.getByTestId("client-editor-discount").fill("5");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByTestId("client-header-discount")).toContainText("20% · VIP");
    await expect(page.getByTestId("client-header-segment")).toBeVisible();

    // Client list: the same discount.
    await page.goto("/admin/clients");
    await expect(page.getByTestId(`client-row-discount-${maria.id}`).first()).toContainText("20% · VIP");

    // Manual booking: the doctor sees the discount when picking the client.
    await page.goto("/admin/calendar");
    await openDayPanel(page);
    await page.getByTestId("day-panel-add").click();
    await page.getByTestId("add-choice-booking").click();
    await page.getByTestId("manual-booking-client-search").fill("мария");
    await page.getByRole("option").filter({ hasText: maria.fullName }).click();
    await expect(page.getByTestId("manual-booking-discount")).toContainText("20% · VIP");
    expect(errors).toEqual([]);
  });

  test("group message: filter, select all found, send; each client's result is shown", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/clients");
    const anna = SEED.clients.anna;
    const maria = SEED.clients.maria;

    // An offer: clients without consent to offers are skipped, with the reason.
    await page.getByPlaceholder("Искать по имени или телефону").first().fill("Anna");
    await expect(page.getByTestId("clients-select-filtered")).toContainText("(1)");
    await page.getByTestId("clients-select-filtered").click();
    await page.getByTestId("clients-send-message").click();
    const modal = page.getByTestId("group-message-modal");
    await expect(modal).toContainText("Получателей: 1");
    await expect(modal).toContainText("Без согласия на акции: 1");
    await modal.getByTestId("group-message-text").fill("Скидка 10% до пятницы");
    page.once("dialog", (dialog) => void dialog.accept());
    await modal.getByRole("button", { name: "Отправить", exact: true }).click();
    await expect(modal.getByTestId(`group-result-${anna.id}`)).toContainText("Пропущено: нет согласия на акции");
    await modal.getByRole("button", { name: "Закрыть" }).last().click();

    // Important information goes to everyone selected, in their own channel.
    await page.getByPlaceholder("Искать по имени или телефону").first().fill("");
    await expect(page.getByTestId("clients-select-filtered")).not.toContainText("(1)");
    await page.getByTestId("clients-select-filtered").click();
    await page.getByTestId("clients-send-message").click();
    await modal.getByLabel(/Важная информация/).check();
    await modal.getByTestId("group-message-text").fill("{{clientName}}, в субботу клиника закрыта.");
    page.once("dialog", (dialog) => void dialog.accept());
    await modal.getByRole("button", { name: "Отправить", exact: true }).click();
    await expect(modal.getByTestId("group-message-results")).toBeVisible();
    await expect(modal.getByTestId(`group-result-${maria.id}`)).toContainText(/Отправлено|В очереди/); // queued at night (quiet hours)
    await expect(modal.getByTestId(`group-result-${anna.id}`)).toContainText(/Отправлено|В очереди/); // queued at night (quiet hours)
    await snap(page, "admin-group-message-result-ru");

    const sms = await (await page.request.get("/api/admin/sms")).json();
    const sent = (sms.queue as Array<{ type: string; clientId?: string; message: string }>).filter(
      (item) => item.type === "group_message" && item.clientId === maria.id
    );
    expect(sent).toHaveLength(1);
    expect(sent[0].message).toBe("Мария, в субботу клиника закрыта.");
    expect(errors).toEqual([]);
  });

  test("group message manually in WhatsApp: a ready link per client, nothing is queued", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/clients");
    const maria = SEED.clients.maria;
    const before = ((await (await page.request.get("/api/admin/sms")).json()).queue as unknown[]).length;

    await page.getByTestId("clients-select-filtered").click();
    await page.getByTestId("clients-send-message").click();
    const modal = page.getByTestId("group-message-modal");
    await modal.getByTestId("group-message-mode-whatsapp").click();
    await expect(modal).toContainText("Ничего не отправляется автоматически");
    await modal.getByLabel(/Важная информация/).check();
    await modal.getByTestId("group-message-text").fill("{{clientName}}, в субботу клиника закрыта.");
    const link = modal.getByTestId(`group-whatsapp-open-${maria.id}`);
    const digits = maria.phone.replace(/\D/g, "");
    await expect(link).toHaveAttribute(
      "href",
      `https://wa.me/${digits}?text=${encodeURIComponent("Мария, в субботу клиника закрыта.")}`
    );
    // No send button: the doctor opens WhatsApp for each client himself.
    await expect(modal.getByRole("button", { name: "Отправить", exact: true })).toHaveCount(0);
    await snap(page, "admin-group-message-whatsapp-ru");

    const after = ((await (await page.request.get("/api/admin/sms")).json()).queue as unknown[]).length;
    expect(after).toBe(before);
    expect(errors).toEqual([]);
  });

  test("clients: online vs doctor-added tabs, archive and restore, blacklist, remove all inactive", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/clients");
    const maria = SEED.clients.maria;
    const rowName = (name: string) => page.locator("table").getByText(name, { exact: true });

    // Tabs with counts; the archive starts empty.
    await expect(page.getByTestId("clients-tab-archive")).toContainText("0");
    await page.getByTestId("clients-tab-doctor").click();
    await expect(page.getByTestId(`client-origin-${maria.id}`).first()).toContainText("Врач");

    // Remove (archive) Maria: she leaves the list and appears in the archive.
    await page.getByTestId("clients-tab-all").click();
    await page.getByLabel(`Выбранные клиенты: ${maria.fullName}`).first().check();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByTestId("clients-archive").click();
    await expect(page.getByText("Перенесено в архив: 1")).toBeVisible();
    await expect(rowName(maria.fullName)).toHaveCount(0);
    await page.getByTestId("clients-tab-archive").click();
    await expect(rowName(maria.fullName)).toBeVisible();

    // Restore her.
    await page.getByLabel(`Выбранные клиенты: ${maria.fullName}`).first().check();
    await page.getByTestId("clients-restore").click();
    await expect(page.getByText("Восстановлено: 1")).toBeVisible();
    await expect(page.getByTestId("clients-tab-archive")).toContainText("0");

    // Blacklist and back.
    await page.getByTestId("clients-tab-all").click();
    await page.getByLabel(`Выбранные клиенты: ${maria.fullName}`).first().check();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByTestId("clients-blacklist").click();
    await expect(page.getByText("Добавлено в чёрный список: 1")).toBeVisible();
    await page.getByLabel(`Выбранные клиенты: ${maria.fullName}`).first().check();
    await expect(page.getByTestId("clients-blacklist")).toContainText("Убрать из чёрного списка");
    await page.getByTestId("clients-blacklist").click();
    await expect(page.getByText("Убрано из чёрного списка: 1")).toBeVisible();

    // "Remove all inactive" says how many first; cancelled here (other tests use those clients).
    let question = "";
    page.once("dialog", (dialog) => {
      question = dialog.message();
      void dialog.dismiss();
    });
    await page.getByTestId("clients-archive-inactive").click();
    // The number depends on what earlier tests did to the seeded clients (a cancelled or missed visit).
    await expect.poll(() => question).toMatch(/неактивных клиентов \([1-9]\d*\)/);
    await expect(page.getByTestId("clients-tab-archive")).toContainText("0");
    expect(errors).toEqual([]);
  });

  test("a segment threshold that does not grow is refused with a clear text", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/settings");
    await page.getByTestId("client-rules-lostDays").fill("30");
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Порог «Потерянный» должен быть больше порога «Активный».")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("client-rules-lostDays")).toHaveValue("180");
  });
});

test("there is no way to delete all clients at once", async ({ page, context }) => {
  await presetLanguage(context, "hy");
  await loginAsAdmin(page);
  await page.goto("/admin/clients");
  await expect(page.getByTestId("clients-archive-inactive")).toBeVisible();
  await expect(page.getByText("Ջնջել բոլոր հաճախորդներին")).toHaveCount(0);
  const before = (await (await page.request.get("/api/admin/clients")).json()).clients.length;
  const status = await page.evaluate(async () =>
    (await fetch("/api/admin/clients", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deleteAll: true, confirmation: "DELETE CLIENTS" }) })).status
  );
  expect(status).toBe(400);
  expect((await (await page.request.get("/api/admin/clients")).json()).clients).toHaveLength(before);
});

import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("personal data", () => {
  test.beforeEach(async ({ context }) => {
    await presetLanguage(context, "ru");
  });

  test("photo and portfolio consents are separate and go to the consent journal", async ({ page }) => {
    const errors = trackPageErrors(page);
    const anna = SEED.clients.anna;
    await loginAsAdmin(page);
    await page.goto(`/admin/clients/${anna.id}`);

    // No photo consent yet: uploading is replaced by a hint.
    await page.getByRole("button", { name: "Фотографии", exact: true }).click();
    await expect(page.getByTestId("client-photos-no-consent")).toBeVisible();

    // The doctor records consent to photos only (not to the portfolio).
    await page.getByRole("button", { name: "Редактировать клиента" }).click();
    await page.getByTestId("client-editor-photos").selectOption("yes");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByTestId("client-photos-no-consent")).toHaveCount(0);

    await page.getByRole("button", { name: "Обзор", exact: true }).click();
    const journal = page.getByTestId("client-consent-journal");
    await expect(journal).toContainText("Фото «до/после»");
    await expect(journal).toContainText("в клинике (врач)");

    // Portfolio: Anna is not offered, because the portfolio consent is separate.
    await page.goto("/admin/portfolio");
    const subject = page.getByTestId("portfolio-subject");
    await expect(subject.locator("option")).toHaveCount(2);

    // The API refuses her photo in the portfolio as well.
    const refused = await page.request.put("/api/admin/portfolio", {
      data: {
        portfolio: [
          {
            id: "portfolio_e2e_anna",
            imageUrl: "/images/doctor.jpg",
            title: { hy: "a", ru: "a", en: "a" },
            order: 1,
            active: true,
            subject: "client",
            clientId: anna.id
          }
        ]
      }
    });
    expect(refused.status()).toBe(409);
    expect((await refused.json()).code).toBe("portfolio_consent_required");

    // With the portfolio consent she can be chosen.
    await page.goto(`/admin/clients/${anna.id}`);
    await page.getByRole("button", { name: "Редактировать клиента" }).click();
    await page.getByTestId("client-editor-portfolio").selectOption("yes");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await page.getByRole("button", { name: "Обзор", exact: true }).click();
    await expect(page.getByTestId("client-consent-journal")).toContainText("Фото в портфолио");
    await page.goto("/admin/portfolio");
    await expect(page.getByTestId("portfolio-subject").locator("option")).toHaveCount(3);
    expect(errors).toEqual([]);
  });

  test("an old client is marked for review; the doctor downloads the data, then erases the client", async ({
    page
  }) => {
    const errors = trackPageErrors(page);
    const lilit = SEED.clients.lilit;
    await loginAsAdmin(page);
    await page.goto(`/admin/clients/${lilit.id}`);
    await expect(page.getByTestId("client-header-retention")).toContainText("Срок хранения истёк");
    await page.getByRole("button", { name: "Обзор", exact: true }).click();

    // "Download all client data": a ZIP with the data.
    const href = await page.getByTestId("client-data-export").getAttribute("href");
    const archive = await page.request.get(href ?? "");
    expect(archive.status()).toBe(200);
    expect(archive.headers()["content-type"]).toContain("application/zip");
    const body = await archive.body();
    expect(body.subarray(0, 2).toString("ascii")).toBe("PK");

    // Erase: only after the confirmation.
    await page.getByTestId("client-anonymize").click();
    await expect(page.getByTestId("client-anonymize-submit")).toBeDisabled();
    await page.getByTestId("client-anonymize-understood").check();
    await page.getByTestId("client-anonymize-submit").click();
    await expect(page).toHaveURL(/\/admin\/clients$/);

    const clients = await (await page.request.get("/api/admin/clients")).json();
    expect(JSON.stringify(clients)).not.toContain(lilit.phone);

    // The activity log keeps who did it, without the name.
    await page.goto(`/admin/audit?clientId=${lilit.id}`);
    const log = page.getByTestId("audit-log");
    await expect(log).toContainText("обезличил");
    await expect(log).toContainText("выгрузил");
    await expect(log).toContainText("смотрел");
    await expect(log).toContainText("удалённый клиент");
    await expect(log).not.toContainText(lilit.fullName);
    expect(errors).toEqual([]);
  });

  test("the privacy policy describes data, retention, access and rights", async ({ page }) => {
    await page.goto("/privacy");
    const policy = page.getByTestId("privacy-policy");
    await expect(page.getByTestId("privacy-draft-notice")).toContainText("Текст должен проверить юрист");
    await expect(policy).toContainText("Кто имеет доступ");
    await expect(policy).toContainText("больше 5 лет");
    await expect(policy).toContainText("получить их копию файлом");
    await expect(policy).toContainText("отдельного согласия");
  });
});

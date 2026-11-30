import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";

test.describe("clinic settings", () => {
  test("the clinic name, address and Facebook from Settings appear on the site and in the policy", async ({
    page,
    context
  }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/settings");

    const name = page.getByTestId("settings-clinic-name-ru");
    const address = page.getByTestId("settings-clinic-address-ru");
    const originalName = await name.inputValue();
    const originalAddress = await address.inputValue();

    await name.fill("Клиника Анны");
    await address.fill("Ереван, Абовяна 1");
    await page.getByPlaceholder("https://www.facebook.com/...").fill("https://www.facebook.com/anna.clinic");
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();

    // The home page is only the first screen; the footer is on the other pages.
    await page.goto("/");
    await expect(page).toHaveTitle(/Клиника Анны/);
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Ереван, Абовяна 1")}`;
    await expect(page.getByTestId("clinic-address-link")).toHaveAttribute("href", mapsHref);
    await page.goto("/about");
    await expect(page.locator("footer")).toContainText("Клиника Анны");
    await expect(page.locator("footer")).toContainText("Ереван, Абовяна 1");
    await expect(page.locator("footer").getByRole("link", { name: "Facebook" })).toHaveAttribute(
      "href",
      "https://www.facebook.com/anna.clinic"
    );
    await expect(page).toHaveTitle(/Клиника Анны/);
    // The address opens Google Maps in the footer too.
    const addressLinks = page.getByTestId("clinic-address-link");
    await expect(addressLinks).toHaveCount(1);
    for (const link of await addressLinks.all()) {
      await expect(link).toHaveAttribute("href", mapsHref);
      await expect(link).toHaveAttribute("target", "_blank");
    }

    await page.goto("/privacy");
    await expect(page.getByTestId("privacy-policy")).toContainText("Клиника Анны");
    await expect(page.getByTestId("privacy-policy")).toContainText("Ереван, Абовяна 1");
    await expect(page.getByTestId("privacy-policy").getByTestId("clinic-address-link").first()).toHaveAttribute(
      "href",
      mapsHref
    );

    // Put the settings back for the other tests.
    await page.goto("/admin/settings");
    await page.getByTestId("settings-clinic-name-ru").fill(originalName);
    await page.getByTestId("settings-clinic-address-ru").fill(originalAddress);
    await page.getByPlaceholder("https://www.facebook.com/...").fill("");
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("the doctor edits the whole About me section in every language; the site shows it", async ({ page, context }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/settings");

    const about = page.getByTestId("settings-about");
    await expect(about).toContainText("Раздел «Обо мне» на сайте");
    await about.getByTestId("settings-about-lang-ru").click();
    await about.getByTestId("settings-about-title").fill("Обо мне");
    await about.getByTestId("settings-about-lead").fill("Доктор Эдгар, косметолог.");
    await about.getByTestId("settings-about-body").fill("");
    await about.getByTestId("settings-about-note").fill("Принимаю по записи.");
    // Remove the first highlight, add a new one.
    await about.getByTestId("settings-about-stat-remove-0").click();
    await about.getByTestId("settings-about-stat-add").click();
    await about.getByTestId("settings-about-stat-input-3").fill("Сертифицированные препараты");
    // Armenian is edited separately.
    await about.getByTestId("settings-about-lang-hy").click();
    await about.getByTestId("settings-about-title").fill("Իմ մասին");
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();

    // The home page has no About section any more: the button opens its own page.
    await page.goto("/");
    await expect(page.locator("#about")).toHaveCount(0);
    await page.getByTestId("hero-about").click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator("h1")).toHaveText("Обо мне");
    const section = page.locator("#about");
    await expect(section).toContainText("Доктор Эдгар, косметолог.");
    await expect(section).toContainText("Принимаю по записи.");
    await expect(section).toContainText("Сертифицированные препараты");
    await expect(section).not.toContainText("15+ лет опыта");

    // Back to the original texts (other tests see the default page).
    await page.goto("/admin/settings");
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByTestId("settings-about-reset").click();
    await page.getByTestId("settings-about-lang-ru").click();
    await page.getByTestId("settings-about-lead").fill(
      "Врач сочетает медицинский опыт, современные косметологические технологии и персональную консультацию, чтобы каждый визит был спокойным, доверительным и премиальным."
    );
    await page.getByRole("button", { name: "Сохранить настройки" }).click();
    await expect(page.getByText("Сохранено")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

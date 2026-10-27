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

    await page.goto("/");
    await expect(page.locator("footer")).toContainText("Клиника Анны");
    await expect(page.locator("footer")).toContainText("Ереван, Абовяна 1");
    await expect(page.locator("footer").getByRole("link", { name: "Facebook" })).toHaveAttribute(
      "href",
      "https://www.facebook.com/anna.clinic"
    );
    await expect(page).toHaveTitle(/Клиника Анны/);
    // The address opens Google Maps, in the hero and in the footer.
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Ереван, Абовяна 1")}`;
    const addressLinks = page.getByTestId("clinic-address-link");
    await expect(addressLinks).toHaveCount(2);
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
});

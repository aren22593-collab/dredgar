import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

// The client card shows and edits first name, last name and father's name separately.
test.describe("client card: first name, last name and father's name each on its own", () => {
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    test(`on ${label}`, async ({ page, context }) => {
      await presetLanguage(context, "hy");
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height: 844 });
      await loginAsAdmin(page);
      await page.goto(`/admin/clients/${SEED.clients.maria.id}`);
      await expect(page.getByTestId("client-name-parts")).toBeVisible();

      await page.getByRole("button", { name: "Խմբագրել հաճախորդին" }).first().click();
      await page.getByTestId("client-first-name").fill("Մարիա");
      await page.getByTestId("client-last-name").fill("Իվանովա");
      await page.getByTestId("client-middle-name").fill(label === "computer" ? "Սերգեյի" : "Պետրոսի");
      await page.screenshot({ path: `test-results/screenshots/client-editor-${label}.png` });
      await page.getByRole("button", { name: /Պահպանել/ }).last().click();

      await expect(page.getByTestId("client-name-first")).toHaveText("Մարիա");
      await expect(page.getByTestId("client-name-last")).toHaveText("Իվանովա");
      await expect(page.getByTestId("client-name-middle")).toHaveText(label === "computer" ? "Սերգեյի" : "Պետրոսի");
      await expect(page.locator("h1").filter({ hasText: "Մարիա Իվանովա" })).toBeVisible();
      await page.getByTestId("client-name-parts").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/screenshots/client-card-${label}.png` });
      expect(errors).toEqual([]);
    });
  }
});

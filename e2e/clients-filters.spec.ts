import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("clients: filters", () => {
  for (const [label, width] of [["computer", 1280], ["phone", 390]] as const) {
    test(`one status list holds debtors, VIP and blacklist; no separate VIP / blacklist / debt filters (${label})`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await presetLanguage(context, "ru");
      const errors = trackPageErrors(page);
      await loginAsAdmin(page);
      await page.goto("/admin/clients");
      const filters = page.getByTestId("clients-filters");
      if (width < 1024) await page.getByTestId("clients-filters-toggle").click();
      await expect(filters).toBeVisible();
      // Channel, status and sort only.
      await expect(filters.locator("select")).toHaveCount(3);
      const status = filters.getByLabel("Статус", { exact: true });
      await expect(status.locator("option")).toContainText(["Все", "С долгом"]);
      await expect(status.locator('option[value="vip"]')).toHaveCount(1);
      await expect(status.locator('option[value="blacklist"]')).toHaveCount(1);

      // Marking a client VIP makes them appear under the VIP status.
      const patch = await page.request.patch(`/api/admin/clients/${SEED.clients.anna.id}`, { data: { isVip: true } });
      expect(patch.ok(), await patch.text()).toBe(true);
      await page.reload();
      if (width < 1024) await page.getByTestId("clients-filters-toggle").click();
      await filters.getByLabel("Статус", { exact: true }).selectOption("vip");
      const annaInList = page.locator(`[data-testid="client-origin-${SEED.clients.anna.id}"]:visible`);
      await expect(annaInList.first()).toBeVisible();
      await filters.getByLabel("Статус", { exact: true }).selectOption("debt");
      await expect(annaInList).toHaveCount(0);
      await page.request.patch(`/api/admin/clients/${SEED.clients.anna.id}`, { data: { isVip: false } });
      expect(errors).toEqual([]);
    });
  }
});

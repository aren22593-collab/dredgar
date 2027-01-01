import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

test.describe("client card: visit history", () => {
  for (const [label, width, who] of [["computer", 1280, "anna"], ["phone", 390, "maria"]] as const) {
  test(`an imported visit whose procedure is not in the services list can be edited and saved (${label})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const clientId = SEED.clients[who].id;
    // Like the Bumpix import: only the old procedure name, no service id.
    const created = await page.request.post(`/api/admin/clients/${clientId}/procedures`, {
      data: { date: "2026-12-05", serviceName: "Биоревитализация (Bumpix) old", price: 40000, comment: "из импорта" }
    });
    expect(created.ok(), await created.text()).toBe(true);
    const recordId = (await created.json()).record.id as string;

    await page.goto(`/admin/clients/${clientId}`);
    await page.getByRole("button", { name: "История", exact: true }).click();
    await page.locator(`[data-testid="procedure-edit-${recordId}"]:visible`).first().click();
    const modal = page.getByTestId("procedure-modal");
    await expect(modal).toContainText("Изменить процедуру");
    await modal.getByTestId("procedure-comment").fill("исправлено врачом");
    await modal.getByTestId("procedure-save").click();
    await expect(modal).toHaveCount(0);

    const records = (await (await page.request.get(`/api/admin/clients/${clientId}/procedures`)).json()).records as Array<{
      id: string;
      serviceName: string;
      comment?: string;
    }>;
    const saved = records.find((record) => record.id === recordId)!;
    expect(saved.comment).toBe("исправлено врачом");
    expect(saved.serviceName).toBe("Биоревитализация (Bumpix) old");
    expect(errors).toEqual([]);
  });
  }
});

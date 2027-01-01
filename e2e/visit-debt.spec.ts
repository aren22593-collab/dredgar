import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors } from "./helpers";
import { SEED } from "./seed.mjs";

/** A debt belongs to one visit: 70 000, paid 40 000, 30 000 is owed for that treatment. */
for (const [width, who] of [[1440, "aram"], [390, "aram"]] as const) {
  test(`a debt is written at the visit, the client is then among the debtors, until it is paid (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    await presetLanguage(context, "hy");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    const clientId = SEED.clients[who].id;
    const debts = async () => (await (await page.request.get("/api/admin/clients")).json()).debts as Record<string, number>;
    const made = await page.request.post(`/api/admin/clients/${clientId}/procedures`, {
      data: { date: "2026-12-20", serviceName: "Բոտուլինոթերապիա", price: 70000, comment: "այցի նշում" }
    });
    const id = (await made.json()).record.id as string;

    await page.goto(`/admin/clients/${clientId}`);
    await expect(page.getByTestId("client-total-debt")).toHaveCount(0);
    await expect(page.getByText("Բալանս", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Պատմություն", exact: true }).click();
    await page.locator(`[data-testid="procedure-edit-${id}"]:visible`).click();
    const modal = page.getByTestId("procedure-modal");
    await modal.getByTestId("procedure-paid").fill("40000");
    await expect(modal.getByTestId("procedure-debt")).toHaveValue("30000");
    await snap(page, `visit-debt-form-${width}`);
    await modal.getByTestId("procedure-save").click();
    await expect(modal).toHaveCount(0);

    const debt = page.locator(`[data-testid="procedure-debt-${id}"]:visible`);
    await expect(debt).toContainText(/30.000/);
    await expect(page.getByTestId("client-total-debt")).toContainText(/30.000/);
    await snap(page, `visit-debt-card-${width}`);
    expect((await debts())[clientId]).toBe(30000);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    page.once("dialog", (dialog) => void dialog.accept());
    await debt.getByRole("button", { name: "Պարտքը վճարված է" }).click();
    await expect(debt).toHaveCount(0);
    await expect(page.getByTestId("client-total-debt")).toHaveCount(0);
    expect((await debts())[clientId]).toBeUndefined();
    const saved = ((await (await page.request.get(`/api/admin/clients/${clientId}/procedures`)).json()).records as Array<{ id: string }>).find((r) => r.id === id);
    expect(saved).toMatchObject({ price: 70000, paid: 70000, debt: 0, comment: "այցի նշում", serviceName: "Բոտուլինոթերապիա" });
    expect(errors).toEqual([]);
  });
}

test("a finished calendar visit can get its payment from the history", async ({ page, context }) => {
  await presetLanguage(context, "hy");
  await loginAsAdmin(page);
  const bookings = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{ id: string; status: string }>;
  const past = bookings.find((b) => b.id === SEED.bookings.past)!;
  if (past.status === "no_show") {
    await page.request.post("/api/admin/bookings", { data: { bookingId: past.id, action: "complete" } });
  }
  await page.goto(`/admin/clients/${SEED.clients.anna.id}`);
  await page.getByRole("button", { name: "Պատմություն", exact: true }).click();
  const visit = page.getByTestId(`history-new-visit-${past.id}`);
  await visit.getByRole("button", { name: "Նշել վճարումը" }).click();
  const modal = page.getByTestId("procedure-modal");
  await expect(modal.getByTestId("procedure-price")).toHaveValue("15000");
  await modal.getByTestId("procedure-paid").fill("10000");
  await expect(modal.getByTestId("procedure-debt")).toHaveValue("5000");
  await modal.getByTestId("procedure-save").click();
  await expect(visit).toHaveCount(0);
  await expect(page.getByTestId("client-total-debt")).toContainText(/5.000/);
  // The list: the amount and the filter.
  await page.goto("/admin/clients");
  await expect(page.getByTestId(`client-debt-${SEED.clients.anna.id}`)).toContainText(/5.000/);
});

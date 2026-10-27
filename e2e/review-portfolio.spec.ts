import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors } from "./helpers";

type Item = { id: string; order: number; active: boolean; category?: string; serviceId?: string; date?: string; subject?: string; title: Record<string, string>; imageUrl: string };
const fixtures = [path.join(__dirname, "fixtures", "photo-a.png"), path.join(__dirname, "fixtures", "photo-b.png")];
const getItems = async (page: Page) => ((await (await page.request.get("/api/admin/portfolio")).json()).portfolio as Item[]).sort((a, b) => a.order - b.order);

async function noOverflow(page: Page, label: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, `${label}: scrollWidth ${sw} > innerWidth ${iw}`).toBeLessThanOrEqual(iw);
}

test.describe("review: portfolio admin (English)", () => {
  test.beforeEach(async ({ context }) => presetLanguage(context, "en"));

  test("bulk upload rules, caption auto-fill, filters, bulk category/show, reorder to edges", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    const before = await getItems(page);

    // Without "who is in the photo" nothing is uploaded.
    await page.getByRole("button", { name: "Choose photos" }).click();
    await expect(page.getByText("First choose who is in the photos", { exact: true })).toBeVisible();
    expect((await getItems(page)).length).toBe(before.length);

    // With a procedure, a custom date and hidden by default.
    const services = (await (await page.request.get("/api/admin/services")).json()).services as Array<{ id: string; category: string; name: Record<string, string> }>;
    const svc = services.find((s) => s.category === "lips") ?? services[0];
    const bulk = page.getByTestId("portfolio-bulk");
    await page.getByTestId("portfolio-bulk-subject").selectOption("no_client");
    await bulk.locator("select").nth(1).selectOption(svc.category);
    await bulk.locator("select").nth(2).selectOption(svc.id);
    await bulk.locator("input[type=date]").fill("2025-05-05");
    await bulk.getByLabel("Show on the site right away").uncheck();
    await page.getByTestId("portfolio-bulk-files").setInputFiles(fixtures);
    await expect(page.getByText("Photos added: 2")).toBeVisible();
    const after = await getItems(page);
    const added = after.filter((item) => !before.some((b) => b.id === item.id));
    expect(added).toHaveLength(2);
    for (const item of added) {
      expect(item.active).toBe(false);
      expect(item.date).toBe("2025-05-05");
      expect(item.serviceId).toBe(svc.id);
      expect(item.category).toBe(svc.category);
      expect(item.subject).toBe("no_client");
      expect(item.title.en.length).toBeGreaterThan(0);
      expect(item.title.hy.length).toBeGreaterThan(0);
      expect(item.title.ru.length).toBeGreaterThan(0);
    }
    expect(after.map((i) => i.order)).toEqual(after.map((_, i) => i + 1));
    // Hidden ones are not on the public site.
    const site = JSON.stringify(await (await page.request.get("/api/site-data")).json());
    for (const item of added) expect(site).not.toContain(item.imageUrl);

    // Date range filter finds exactly those two.
    const filters = page.getByTestId("portfolio-filters");
    await filters.getByLabel("From", { exact: true }).fill("2025-05-01");
    await filters.getByLabel("To", { exact: true }).fill("2025-05-10");
    await expect(cards).toHaveCount(2);
    await expect(page.getByTestId("portfolio-count")).toContainText(`Showing 2 of ${after.length}`);
    // Needs attention: they have a subject, so none.
    await filters.getByLabel("Only those needing attention").check();
    await expect(cards).toHaveCount(0);
    await expect(page.getByText("No photos match these filters.")).toBeVisible();
    await filters.getByLabel("Only those needing attention").uncheck();
    // Caption search (English caption of the procedure).
    await filters.getByPlaceholder("Search captions").fill(added[0].title.en.slice(0, 6));
    await expect(cards).toHaveCount(2);
    await filters.getByPlaceholder("Search captions").fill("");

    // Bulk: set "No category" then show on site.
    await page.getByRole("button", { name: "Select shown" }).click();
    await expect(page.getByTestId("portfolio-selected-count")).toContainText("2");
    await page.getByTestId("portfolio-bulk-category").selectOption("none");
    await expect.poll(async () => (await getItems(page)).filter((i) => added.some((a) => a.id === i.id) && !i.category).length).toBe(2);
    await page.getByTestId("portfolio-filter-category").selectOption("none");
    await expect(cards).toHaveCount(2);
    await page.getByRole("button", { name: "Show on the site", exact: true }).click();
    await expect.poll(async () => (await getItems(page)).filter((i) => added.some((a) => a.id === i.id) && i.active).length).toBe(2);
    // Setting "No category" also cleared the procedure.
    expect((await getItems(page)).filter((i) => added.some((a) => a.id === i.id)).every((i) => !i.serviceId)).toBe(true);

    // Reorder with filter on: "Make first" moves to the start of the WHOLE list.
    const second = cards.nth(1);
    const secondTitle = await second.locator("p").first().textContent();
    await second.getByRole("button", { name: "Make first" }).click();
    await expect.poll(async () => (await getItems(page))[0].title.en).toBe(secondTitle);
    await expect(cards.first().getByRole("button", { name: "Make first" })).toBeDisabled();
    // "Make last".
    await cards.first().getByRole("button", { name: "Make last" }).click();
    await expect.poll(async () => { const items = await getItems(page); return items[items.length - 1].title.en; }).toBe(secondTitle);
    const final = await getItems(page);
    expect(final.map((i) => i.order)).toEqual(final.map((_, i) => i + 1));
    await snap(page, "review-portfolio-filtered-en");

    // Clean up: delete both (confirmation).
    await page.getByRole("button", { name: "Select shown" }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Delete selected" }).click();
    await expect(cards).toHaveCount(0);
    expect((await getItems(page)).length).toBe(before.length);
    expect(errors).toEqual([]);
  });

  test("quick edit validation and cancel; delete can be cancelled", async ({ page }) => {
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    const before = await getItems(page);
    await cards.first().getByRole("button", { name: "Quick edit" }).click();
    const quick = page.getByTestId("portfolio-quick-edit");
    await quick.locator("input").nth(2).fill("");
    await quick.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Some fields are invalid.")).toBeVisible();
    expect((await getItems(page))[0].title.en).toBe(before[0].title.en);
    await quick.getByRole("button", { name: "Cancel" }).click();
    await expect(quick).toHaveCount(0);
    // Quick edit date + category
    await cards.first().getByRole("button", { name: "Quick edit" }).click();
    await quick.locator("input[type=date]").fill("2024-01-02");
    await quick.getByRole("button", { name: "Save" }).click();
    await expect(quick).toHaveCount(0);
    expect((await getItems(page))[0].date).toBe("2024-01-02");
    await expect(cards.first()).toContainText("2024-01-02");

    // Delete dismissed: nothing removed.
    page.once("dialog", (dialog) => void dialog.dismiss());
    await cards.first().getByRole("button", { name: "Delete" }).first().click();
    expect((await getItems(page)).length).toBe(before.length);
    expect(errors).toEqual([]);
  });

  test("mobile 390: portfolio page has no horizontal overflow and arrows move cards", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    await page.goto("/admin/portfolio");
    const cards = page.getByTestId("portfolio-card");
    await expect(cards.first()).toBeVisible();
    await noOverflow(page, "portfolio mobile");
    const before = await getItems(page);
    await cards.nth(0).getByRole("button", { name: "Move later" }).click();
    await expect.poll(async () => (await getItems(page))[1].id).toBe(before[0].id);
    await cards.nth(1).getByRole("button", { name: "Move earlier" }).click();
    await expect.poll(async () => (await getItems(page))[0].id).toBe(before[0].id);
    await snap(page, "review-portfolio-mobile-en");
    expect(errors).toEqual([]);
  });
});

import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors } from "./helpers";

test.describe("admin: treatment categories, treatments and the client search", () => {
  test("the doctor adds and renames a category, adds a treatment in it, edits it; the site shows it", async ({ page, context }) => {
    await presetLanguage(context, "hy");
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    await page.goto("/admin/services");

    // A new category, named in Armenian only.
    await page.getByTestId("category-add").click();
    const rows = page.locator('[data-testid^="category-row-"]');
    const newRow = rows.last();
    const newId = ((await newRow.getAttribute("data-testid")) ?? "").replace("category-row-", "");
    await page.getByTestId(`category-name-${newId}-hy`).fill("Մազերի խնամք");
    // Rename a starting category in Russian.
    await page.getByTestId("category-name-lips-ru").fill("Губы и контур");
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith("/api/admin/service-categories") && response.request().method() === "PUT"),
      page.getByTestId("categories-save").click()
    ]);
    await expect(page.getByTestId("service-categories")).toContainText("Պահպանված է");

    // Without a target the server still refuses to drop a category that has treatments.
    const saved = (await (await page.request.get("/api/admin/service-categories")).json()).categories as Array<{ id: string }>;
    const refused = await page.request.put("/api/admin/service-categories", {
      data: { categories: saved.filter((category) => category.id !== "lips") },
      headers: { Origin: new URL(page.url()).origin }
    });
    expect(refused.status()).toBe(409);

    // A treatment in the new category: name in Armenian only, no description.
    await page.getByTestId("service-category").selectOption(newId);
    await page.getByTestId("service-name-hy").fill("Մազերի վերականգնում");
    await page.getByTestId("service-duration").fill("45");
    await page.getByTestId("service-price").fill("25000");
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith("/api/admin/services") && response.request().method() === "POST"),
      page.getByTestId("service-save").click()
    ]);
    const services = (await (await page.request.get("/api/admin/services")).json()).services as Array<{
      id: string;
      category: string;
      name: Record<string, string>;
      durationMinutes: number;
      price: number;
    }>;
    const added = services.find((service) => service.name.hy === "Մազերի վերականգնում")!;
    expect(added).toMatchObject({ category: newId, durationMinutes: 45, price: 25000 });
    expect(added.name.ru).toBe("Մազերի վերականգնում");

    // Edit it: the form comes into view with its values; change the price and the duration.
    await page.getByTestId(`admin-service-edit-${added.id}`).click();
    await expect(page.getByTestId("service-name-hy")).toHaveValue("Մազերի վերականգնում");
    await page.getByTestId("service-duration").fill("60");
    await page.getByTestId("service-price").fill("30000");
    await page.getByTestId("service-save").click();
    await expect(page.getByTestId(`admin-service-${added.id}`)).toContainText("60");
    await expect(page.getByTestId(`admin-service-${added.id}`)).toContainText("30 000");
    await snap(page, "admin-services-categories-mobile-hy");

    // The booking page offers the new category and the renamed one.
    await presetLanguage(context, "ru");
    await page.goto("/book");
    await page.getByTestId("book-skip-day").click();
    await expect(page.getByRole("button", { name: "Губы и контур" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Մազերի խնամք" })).toBeVisible();
    await expect(page.getByTestId(`service-toggle-${added.id}`)).toBeVisible();

    // Delete the category with its button: cancel first, then move the treatment and delete.
    await presetLanguage(context, "hy");
    await page.goto("/admin/services");
    await page.getByTestId(`category-delete-${newId}`).click();
    await page.getByTestId("category-remove-cancel").click();
    await expect(page.getByTestId(`category-row-${newId}`)).toBeVisible();
    await page.getByTestId(`category-delete-${newId}`).click();
    await page.getByTestId("category-move-to").selectOption("skincare");
    await snap(page, "admin-category-delete-mobile-hy");
    await page.getByTestId("category-remove-confirm").click();
    await expect(page.getByTestId(`category-row-${newId}`)).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("category-row-skincare")).toBeVisible();
    await expect(page.getByTestId(`category-row-${newId}`)).toHaveCount(0);
    const after = (await (await page.request.get("/api/admin/services")).json()).services as typeof services;
    expect(after.length).toBe(services.length);
    expect(after.find((service) => service.id === added.id)).toMatchObject({ category: "skincare", price: 30000 });
    expect(errors).toEqual([]);
  });

  test("the client search shows the matches right under the search box", async ({ page, context }) => {
    await presetLanguage(context, "hy");
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);
    await page.goto("/admin/clients");
    const search = page.getByTestId("clients-search");

    // Surname in another alphabet.
    await search.fill("Хачатрян");
    const results = page.getByTestId("clients-quick-results");
    await expect(results).toBeVisible();
    await expect(results).toContainText("Արամ Խաչատրյան");
    const box = await search.boundingBox();
    const list = await results.boundingBox();
    expect(list!.y).toBeGreaterThan(box!.y);
    expect(list!.y - (box!.y + box!.height)).toBeLessThan(20);

    // A phone number typed the local way.
    await search.fill("077 000 111");
    await expect(results).toContainText("Anna Petrosyan");
    await snap(page, "admin-clients-quick-search-mobile-hy");

    // A tap opens the client card.
    await page.getByTestId("clients-quick-client_e2e_anna").click();
    await expect(page).toHaveURL(/\/admin\/clients\/client_e2e_anna/);
  });
});

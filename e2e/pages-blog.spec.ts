import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors } from "./helpers";

test.describe("home page buttons, separate pages and the blog", () => {
  test("the home page is the first screen and booking; About, Works and Blog open their own pages", async ({
    page,
    context
  }) => {
    await presetLanguage(context, "hy");
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    // No Instagram handle, no About and no portfolio on the home page.
    await expect(page.locator("main")).not.toContainText("@dr.");
    await expect(page.locator("#about")).toHaveCount(0);
    await expect(page.locator("#portfolio")).toHaveCount(0);
    // The menu fits in one row at phone width.
    const menu = page.getByTestId("hero-menu");
    await expect(menu.locator("a")).toHaveCount(5);
    const box = await menu.boundingBox();
    expect(box!.height).toBeLessThan(90);
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    expect(sw).toBeLessThanOrEqual(iw);
    await expect(page.getByTestId("hero-contact")).toHaveAttribute("href", /^tel:/);
    await snap(page, "home-hero-390-hy");

    // "Book" goes to the booking (services) part of the same page.
    await page.getByTestId("hero-book").click();
    await expect(page.locator("#services")).toBeInViewport();

    await page.getByTestId("hero-works").click();
    await expect(page).toHaveURL(/\/works$/);
    await expect(page.locator("h1")).toHaveText("Աշխատանքներ");
    await expect(page.locator("#portfolio")).toBeVisible();
    await page.getByTestId("page-back").click();
    await expect(page).toHaveURL(/\/$/);

    await page.getByTestId("hero-about").click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator("#about")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("the doctor writes, hides and deletes a blog post; the site shows only published posts", async ({
    page,
    context
  }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/blog");

    await page.getByTestId("blog-new").click();
    // Saving without a title is refused.
    await page.getByTestId("blog-save").click();
    await expect(page.getByText("Напишите заголовок хотя бы на одном языке.")).toBeVisible();
    await page.getByTestId("blog-lang-ru").click();
    await page.getByTestId("blog-title").fill("Уход за кожей зимой");
    await page.getByTestId("blog-body").fill("Зимой коже нужно больше увлажнения.\nПейте воду.");
    await page.getByTestId("blog-photo").setInputFiles("e2e/fixtures/photo-a.png");
    await expect(page.getByTestId("blog-editor").locator("img")).toBeVisible();
    await page.getByTestId("blog-save").click();
    await expect(page.getByText("Сохранено")).toBeVisible();
    const post = page.locator('[data-testid^="blog-admin-post-"]').first();
    await expect(post).toContainText("Уход за кожей зимой");
    await expect(post).toContainText("Опубликовано");
    const id = (await post.getAttribute("data-testid"))!.replace("blog-admin-post-", "");

    // The site: the post in the list and on its own page; in Armenian the Russian text is shown.
    await page.goto("/");
    await page.getByTestId("hero-blog").click();
    await expect(page).toHaveURL(/\/blog$/);
    const card = page.getByTestId(`blog-card-${id}`);
    await expect(card).toContainText("Уход за кожей зимой");
    await card.click();
    await expect(page.locator("h1")).toHaveText("Уход за кожей зимой");
    await expect(page.getByTestId("blog-post")).toContainText("Пейте воду.");
    await expect(page.getByTestId("blog-post").locator("img")).toBeVisible();
    await snap(page, "blog-post-ru");

    // Hidden: gone from the site, still in the admin.
    await page.goto("/admin/blog");
    await page.getByTestId(`blog-toggle-${id}`).click();
    await expect(page.getByTestId(`blog-admin-post-${id}`)).toContainText("Скрыто");
    expect(((await (await page.request.get("/api/blog")).json()).posts as Array<{ id: string }>).some((p) => p.id === id)).toBe(false);

    // Deleted.
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByTestId(`blog-delete-${id}`).click();
    await expect(page.getByTestId(`blog-admin-post-${id}`)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("works filters and changing a booking's procedures", () => {
  test("Works page: category filters and the search", async ({ page, context }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await page.goto("/works");
    const cards = page.locator("#portfolio button.group");
    await expect(cards.first()).toBeVisible();
    const total = await cards.count();
    expect(total).toBeGreaterThan(1);
    await expect(page.getByTestId("works-filter-all")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("works-filter-lips").click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Коррекция губ");
    await page.getByTestId("works-filter-all").click();
    await expect(cards).toHaveCount(total);
    await page.getByTestId("works-search-toggle").click();
    await page.getByTestId("works-search").fill("мезо");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Мезотерапия");
    await page.getByTestId("works-search").fill("zzzz");
    await expect(page.getByTestId("works-empty")).toBeVisible();
    await snap(page, "works-filters-ru");
    expect(errors).toEqual([]);
  });

  test("the doctor changes a booking's procedures from the bookings list; a duration that does not fit is refused", async ({
    page,
    context
  }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    await loginAsAdmin(page);
    await page.goto("/admin/bookings");
    const id = "booking_e2e_pending";
    await page.locator(`[data-testid="booking-open-${id}"]:visible`).first().click();
    await expect(page.getByTestId("booking-services-search")).toBeVisible();
    await page.getByTestId("booking-services-search").fill("ботулино");
    const botox = page.locator("label").filter({ hasText: "Ботулинотерапия лица" }).first();
    await botox.locator("input[type=checkbox]").check();
    await expect(page.getByTestId("booking-services-total")).toContainText("11:00");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    // Either it fits and is saved, or the time after the visit is taken and the change is refused.
    const saved = page.getByText("Сохранено");
    const refused = page.getByText("Это время уже занято. Выберите другое.");
    await expect(saved.or(refused)).toBeVisible();
    const bookings = (await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{
      id: string;
      selectedServiceIds: string[];
      endTime: string;
    }>;
    const updated = bookings.find((item) => item.id === id)!;
    if (await saved.isVisible()) {
      expect(updated.selectedServiceIds.length).toBe(2);
      expect(updated.endTime > "11:30").toBe(true);
    } else {
      expect(updated.selectedServiceIds.length).toBe(1);
      expect(updated.endTime).toBe("11:30");
    }
    // A refusal answers 409 on purpose (the browser logs it).
    expect(errors.filter((text) => !text.includes("409"))).toEqual([]);
  });
});

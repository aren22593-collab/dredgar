import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, snap, trackPageErrors } from "./helpers";

test.describe("home page buttons, separate pages and the blog", () => {
  test("the home page is only the first screen; Book, About, Works and Blog open their own pages", async ({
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

    // Under the first screen: the doctor's blog (no booking form).
    await expect(page.getByTestId("home-blog")).toBeAttached();
    await expect(page.getByTestId("service-toggle-consultation-primary")).toHaveCount(0);
    await expect(page.locator("footer")).toHaveCount(0);
    // "Book" opens its own page, which starts with the calendar.
    await page.getByTestId("hero-book").click();
    await expect(page).toHaveURL(/\/book$/);
    await expect(page.getByTestId("overview-calendar")).toBeVisible();
    await page.getByTestId("page-back").click();
    await expect(page).toHaveURL(/\/$/);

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
    // The home page shows the post under the first screen too.
    await expect(page.getByTestId("home-blog").getByTestId(`blog-card-${id}`)).toContainText("Уход за кожей зимой");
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
    // Another test may have confirmed it already: the search finds it either way.
    await page.getByPlaceholder("Искать по имени или телефону").fill("091 123 456");
    await page.locator(`[data-testid="booking-open-${id}"]:visible`).first().click();
    await expect(page.getByTestId("booking-services-search")).toBeVisible();
    // Only the booking's own procedures until a category is picked; then that category's.
    const rows = page.locator("label:has(input[type=checkbox])").filter({ has: page.locator("strong") });
    const before = await rows.count();
    await page.getByTestId("booking-services-category").selectOption("botox");
    await expect(page.locator("label").filter({ hasText: "Ботулинотерапия лица" }).first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(before);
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

test.describe("blog media and the calendar for the doctor", () => {
  test("a post with a photo, a video and a YouTube video, each with a caption", async ({ page, context }) => {
    await presetLanguage(context, "ru");
    const errors = trackPageErrors(page);
    // No internet in the test run: YouTube pictures and the player are answered empty.
    await page.route(/youtube|ytimg/, (route) => route.fulfill({ status: 204, body: "" }));
    await loginAsAdmin(page);
    await page.goto("/admin/blog");
    await page.getByTestId("blog-new").click();
    await page.getByTestId("blog-lang-ru").click();
    await page.getByTestId("blog-title").fill("Видео о процедуре");
    await page.getByTestId("blog-body").fill("Смотрите, как проходит процедура.");

    await page.getByTestId("blog-media-add-photo").setInputFiles("e2e/fixtures/photo-a.png");
    await expect(page.getByTestId("blog-media-item-0")).toBeVisible();
    await page.getByTestId("blog-media-caption-0").fill("До процедуры");

    // A tiny MP4 (the server checks the "ftyp" signature).
    const mp4 = Buffer.concat([
      Buffer.from([0, 0, 0, 24]),
      Buffer.from("ftypisom"),
      Buffer.alloc(2048, 1)
    ]);
    await page.getByTestId("blog-media-add-video").setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: mp4 });
    await expect(page.getByTestId("blog-media-item-1")).toBeVisible();
    await page.getByTestId("blog-media-caption-1").fill("Сама процедура");

    page.once("dialog", (dialog) => void dialog.accept("https://youtu.be/dQw4w9WgXcQ"));
    await page.getByTestId("blog-media-add-youtube").click();
    await expect(page.getByTestId("blog-media-item-2")).toBeVisible();
    await page.getByTestId("blog-media-caption-2").fill("Интервью");

    await page.getByTestId("blog-save").click();
    await expect(page.getByText("Сохранено")).toBeVisible();

    const posts = (await (await page.request.get("/api/blog")).json()).posts as Array<{
      id: string;
      media: Array<{ kind: string; src: string; caption: { ru: string } }>;
    }>;
    const post = posts.find((item) => item.media?.length === 3)!;
    expect(post.media.map((item) => item.kind)).toEqual(["image", "video", "youtube"]);
    expect(post.media[2].src).toBe("dQw4w9WgXcQ");

    // The video file is served with Range support.
    const range = await page.request.get(post.media[1].src, { headers: { Range: "bytes=0-99" } });
    expect(range.status()).toBe(206);
    expect(range.headers()["content-range"]).toBe(`bytes 0-99/${mp4.length}`);
    // A non-video upload is refused.
    const bad = await page.request.post("/api/admin/blog/upload", {
      headers: { "Content-Type": "video/mp4" },
      data: Buffer.from("<html>not a video</html>")
    });
    expect(bad.status()).toBe(400);

    await page.goto(`/blog/${post.id}`, { waitUntil: "domcontentloaded" });
    const media = page.getByTestId("blog-media");
    await expect(media.locator("figcaption")).toHaveText(["До процедуры", "Сама процедура", "Интервью"]);
    await expect(media.locator("video")).toHaveCount(1);
    await expect(media.locator("iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    // A direct link keeps the page responsive and sets the tab title.
    await expect(page).toHaveTitle(/^Видео о процедуре — /);
    expect(errors.filter((text) => !/video|media|Failed to load resource/i.test(text))).toEqual([]);
  });

  test("calendar: the doctor books on a non-working day", async ({ page, context }) => {
    await presetLanguage(context, "ru");
    await loginAsAdmin(page);
    await page.goto("/admin/calendar");
    // Next Sunday (a day off in the seed schedule).
    const sunday = new Date();
    sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7 || 7));
    const key = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`;
    await page.getByTestId("calendar-view-week").click();
    const column = page.getByTestId(`calendar-column-${key}`);
    await expect(page.getByTestId("calendar-week-grid")).toBeVisible();
    if (!(await column.isVisible())) await page.getByRole("button", { name: "Следующий" }).click();
    await expect(page.getByTestId(`calendar-column-${key}`)).toBeVisible();
    await expect(page.getByTestId(`calendar-day-off-${key}`)).toHaveText("Нерабочий день");

    await page.getByTestId(`calendar-cell-${key}-12:00`).click();
    await page.getByTestId("add-choice-booking").click();
    await page.getByTestId("manual-booking-full-name").fill("Воскресный Клиент");
    await page.getByTestId("manual-booking-phone").fill("099 777 123");
    await page.getByTestId("manual-booking-service-search").fill("konsultacia");
    await page.getByTestId("manual-booking-services").locator("button, label").filter({ hasText: "Консультация косметолога" }).first().click();
    await page.getByRole("button", { name: "Сохранить" }).click();
    await expect(page.getByTestId(`calendar-column-${key}`).getByText("12:00–12:30")).toBeVisible();
    const created = ((await (await page.request.get("/api/admin/bookings")).json()).bookings as Array<{
      date: string;
      startTime: string;
    }>).find((item) => item.date === key && item.startTime === "12:00");
    expect(created).toBeTruthy();
  });
});

import { expect, test } from "@playwright/test";
import { loginAsAdmin, presetLanguage, trackPageErrors } from "./helpers";

/** The Instagram card on the blog page (Instagram itself is played by the test). */
test("Instagram is connected with a key and brings hidden posts", async ({ page, context }) => {
  await presetLanguage(context, "ru");
  const errors = trackPageErrors(page);
  expect((await page.request.get("/api/admin/instagram")).status()).toBe(401);
  await loginAsAdmin(page);
  expect(await (await page.request.get("/api/admin/instagram")).json()).toEqual({ connected: false });

  await page.route("**/api/admin/instagram", async (route) => {
    if (route.request().method() === "GET") return route.continue();
    expect(route.request().postDataJSON()).toEqual({ token: "IGAA0123456789012345678901234" });
    return route.fulfill({ json: { success: true, connected: true, username: "dr.edgar__" } });
  });
  await page.route("**/api/admin/instagram/sync", (route) => route.fulfill({ json: { success: true, status: "ok", added: 2 } }));

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin/blog");
    await page.getByTestId("instagram-connect").click();
    await expect(page.getByTestId("instagram-key")).toHaveAttribute("type", "password");
    await page.getByTestId("instagram-key").fill("IGAA0123456789012345678901234");
    await page.getByTestId("instagram-save").click();
    const card = page.getByTestId("instagram-card");
    await expect(card).toContainText("@dr.edgar__");
    await page.getByTestId("instagram-check").click();
    await expect(page.getByTestId("instagram-notice")).toContainText("Загружено постов: 2");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  expect(errors).toEqual([]);
});

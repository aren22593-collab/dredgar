import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { buildSeedData } from "./seed.mjs";

/**
 * Review 4: without TELEGRAM_CLIENT_BOT_USERNAME the booking form offers only
 * SMS and WhatsApp. Runs its own app on port 3211 from a throwaway temp copy
 * (prefix "edgar-e2e-", cleaned up by e2e/server.mjs on the next run), never on
 * this project's storage/.
 */

const PORT = 3211;
const BASE = `http://localhost:${PORT}`;
const projectRoot = path.resolve(__dirname, "..");
let child: ChildProcess | undefined;

test.describe("review4: no clients' bot configured", () => {
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "edgar-e2e-"));
    for (const file of ["package.json", "next.config.mjs"]) fs.copyFileSync(path.join(projectRoot, file), path.join(workDir, file));
    for (const name of [".next", "node_modules"]) fs.symlinkSync(path.join(projectRoot, name), path.join(workDir, name), "junction");
    fs.cpSync(path.join(projectRoot, "public", "images"), path.join(workDir, "public", "images"), { recursive: true });
    fs.mkdirSync(path.join(workDir, "public", "uploads", "portfolio"), { recursive: true });
    fs.mkdirSync(path.join(workDir, "storage"), { recursive: true });
    fs.writeFileSync(path.join(workDir, "storage", "app-data.json"), JSON.stringify(buildSeedData(new Date()), null, 2));
    const env: Record<string, string | undefined> = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^(TELEGRAM_|GOOGLE_|SMS_|SMSGATE_|WHATSAPP_|MESSAGES_|STORAGE_|BACKUP_|ADMIN_|NEXT_PUBLIC_)/.test(key))
    );
    Object.assign(env, {
      NODE_ENV: "production",
      ADMIN_PASSWORD: "e2e-admin-password",
      ADMIN_SESSION_SECRET: "e2e-session-secret",
      CLINIC_TIMEZONE: "Asia/Yerevan",
      GOOGLE_CALENDAR_ENABLED: "false",
      SMS_PROVIDER: "mock",
      SMS_AUTO_SEND_ENABLED: "false",
      SCHEDULER_ENABLED: "false"
    });
    child = spawn(process.execPath, [path.join(workDir, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT)], {
      cwd: workDir,
      env: env as NodeJS.ProcessEnv,
      stdio: "ignore"
    });
    const deadline = Date.now() + 120_000;
    for (;;) {
      try {
        if ((await fetch(`${BASE}/api/site-data`)).ok) break;
      } catch {
        // not up yet
      }
      if (Date.now() > deadline) throw new Error("second server did not start");
      await new Promise((r) => setTimeout(r, 500));
    }
  });

  test.afterAll(() => {
    child?.kill();
  });

  test("the form at 390 px has no channel choice (SMS only); a Telegram choice sent anyway gets no link", async ({ page, request }) => {
    const site = await (await request.get(`${BASE}/api/site-data`)).json();
    expect(site.telegramAvailable).not.toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/book`);
    await page.getByTestId("book-skip-day").click();
    await page.getByTestId("service-toggle-consultation-primary").click();
    await page.getByTestId("book-next").click();
    await page.getByTestId("booking-suggestion-0").click();
    await page.getByTestId("book-next").click();
    // Without the clients' bot SMS is the only automatic channel: nothing to pick.
    await expect(page.getByTestId("booking-first-name")).toBeVisible();
    await expect(page.getByTestId("booking-channel")).toHaveCount(0);
    await expect(page.getByTestId("booking-channel-whatsapp")).toHaveCount(0);
    await expect(page.getByTestId("booking-channel-telegram")).toHaveCount(0);
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    expect(sw).toBeLessThanOrEqual(iw);

    // A crafted request with "telegram" is not promised a link.
    const avail = await request.post(`${BASE}/api/availability`, {
      data: { selectedServiceIds: ["consultation-primary"], dateFrom: site.today ?? new Date().toISOString().slice(0, 10), daysAhead: 14 }
    });
    const slot = ((await avail.json()).slots as Array<{ date: string; startTime: string; endTime: string }>).at(-1)!;
    const r = await request.post(`${BASE}/api/booking`, {
      headers: { "X-Forwarded-For": "198.51.100.45" },
      data: {
        firstName: "No",
        lastName: "Bot",
        phone: "+37494444002",
        selectedServiceIds: ["consultation-primary"],
        selectedSlot: slot,
        comment: "",
        dataConsent: true,
        preferredChannel: "telegram"
      }
    });
    const text = await r.text();
    expect(r.status(), text).toBe(201);
    expect(text).not.toContain("t.me/");
    expect(JSON.parse(text).booking?.telegramLinkSentBySms).toBeFalsy();
  });
});

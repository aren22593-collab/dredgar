import { createHmac } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { loginAsAdmin } from "./helpers";
import { E2E_SMSGATE_KEY, SEED } from "./seed.mjs";

/** An incoming SMS as "SMS Gateway for Android" sends it, signed. */
const incomingSms = (request: APIRequestContext, sender: string, message: string) => {
  const body = JSON.stringify({ event: "sms:received", payload: { sender, message } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", E2E_SMSGATE_KEY).update(body + timestamp, "utf8").digest("hex");
  return request.post("/api/sms/webhook", {
    data: body,
    headers: { "Content-Type": "application/json", "X-Timestamp": timestamp, "X-Signature": signature }
  });
};

test.describe("incoming SMS", () => {
  test("a free-text answer gets one SMS with the booking link per day; strangers get nothing", async ({ page }) => {
    const anna = SEED.clients.anna;
    expect((await incomingSms(page.request, anna.phone, "Здравствуйте, а есть время в субботу?")).status()).toBe(200);
    expect((await incomingSms(page.request, anna.phone, "Алло?")).status()).toBe(200);
    // A number the clinic never texted (e.g. the doctor's private contacts).
    expect((await incomingSms(page.request, "+37498765432", "Привет")).status()).toBe(200);

    await loginAsAdmin(page);
    const data = await (await page.request.get("/api/admin/sms")).json();
    const replies = (data.queue as Array<{ type: string; phone: string; message: string }>).filter(
      (item) => item.type === "sms_auto_reply"
    );
    expect(replies).toHaveLength(1);
    expect(replies[0].phone).toBe(anna.phone);
    expect(replies[0].message).toBe("Կարող եք գրանցվել այս հղումով՝ https://dredgar.example/#booking");
  });
});

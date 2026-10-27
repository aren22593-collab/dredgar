import { expect, test } from "@playwright/test";

// Runs last (files run in name order with one worker): it uses up the
// availability rate limit for a minute.
test.describe("security", () => {
  test("security headers on pages and the API", async ({ request }) => {
    const page = await request.get("/");
    const headers = page.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();

    const api = await request.get("/api/site-data");
    expect(api.headers()["cache-control"]).toContain("no-store");
    expect(api.headers()["x-robots-tag"]).toContain("noindex");
  });

  test("message webhooks refuse unsigned requests", async ({ request }) => {
    const body = { event: "sms:received", payload: { sender: "+37491000000", message: "2" } };
    expect((await request.post("/api/sms/webhook", { data: body })).status()).toBe(401);
    expect(
      (
        await request.post("/api/sms/webhook", {
          data: body,
          headers: { "X-Signature": "00", "X-Timestamp": String(Math.floor(Date.now() / 1000)) }
        })
      ).status()
    ).toBe(401);
    expect((await request.post("/api/whatsapp/webhook", { data: { entry: [] } })).status()).toBe(401);
    expect(
      (await request.get("/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1")).status()
    ).toBe(403);
    expect((await request.post("/api/telegram/client-webhook", { data: {} })).status()).toBe(401);
  });

  test("public site data shows blocked time but never its reason", async ({ request }) => {
    const response = await request.get("/api/site-data");
    const text = await response.text();
    const data = JSON.parse(text) as { blockedTimes: Array<Record<string, unknown>> };

    expect(data.blockedTimes.length).toBeGreaterThan(0);
    expect(data.blockedTimes.every((item) => !("reason" in item))).toBe(true);
    expect(text).not.toContain("Private e2e reason");
  });

  test("unknown errors get a generic text", async ({ request }) => {
    const response = await request.post("/api/availability", {
      headers: { "Content-Type": "application/json" },
      data: Buffer.from("{not json")
    });
    const body = await response.json();
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(body.message).toBe("Request failed");
    expect(JSON.stringify(body)).not.toMatch(/JSON|position|token/i);
  });

  test("availability is rate limited per client", async ({ request }) => {
    const statuses: number[] = [];
    for (let index = 0; index < 70; index += 1) {
      const response = await request.post("/api/availability", {
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.7" },
        data: {}
      });
      statuses.push(response.status());
      if (response.status() === 429) {
        expect(Number(response.headers()["retry-after"])).toBeGreaterThan(0);
        expect((await response.json()).code).toBe("too_many_requests");
        break;
      }
    }
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.length).toBe(61);
  });
});

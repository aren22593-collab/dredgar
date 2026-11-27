import { afterEach, describe, expect, it, vi } from "vitest";
import { sendDoctorMessage } from "./doctorBot";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("doctor's Telegram messages", () => {
  it("follow the group to its new supergroup id once", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "t");
    vi.stubEnv("TELEGRAM_CHAT_ID", "-100");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const chats: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const chat = JSON.parse(String(init.body)).chat_id as string;
        chats.push(chat);
        return chat === "-100"
          ? new Response(JSON.stringify({ ok: false, parameters: { migrate_to_chat_id: -1003642295522 } }), { status: 400 })
          : new Response(JSON.stringify({ ok: true }), { status: 200 });
      })
    );
    expect(await sendDoctorMessage("Утренняя сводка")).toBe(true);
    expect(chats).toEqual(["-100", "-1003642295522"]);
  });

  it("reports a plain failure without retrying", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "t");
    vi.stubEnv("TELEGRAM_CHAT_ID", "-100");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: false }), { status: 403 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendDoctorMessage("x")).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

/**
 * Plain messages to the doctor's Telegram chat (TELEGRAM_BOT_TOKEN +
 * TELEGRAM_CHAT_ID): morning summary, "a client cancelled", reasons,
 * birthdays, messages from clients. Without the token the text only goes to
 * the server log. Never throws.
 */

/** Telegram refuses longer messages. */
export const TELEGRAM_TEXT_LIMIT = 4096;

export async function sendDoctorMessage(text: string): Promise<boolean> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? "").trim();
  const body =
    text.length > TELEGRAM_TEXT_LIMIT ? `${text.slice(0, TELEGRAM_TEXT_LIMIT - 1)}…` : text;

  if (!token || !chatId) {
    console.info("[MockTelegram] doctor message", { text: body });
    return true;
  }

  const send = (chat: string) =>
    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: body }),
      signal: AbortSignal.timeout(15_000)
    });

  try {
    let response = await send(chatId);
    if (!response.ok) {
      // The doctor's group became a supergroup and got a new id: Telegram
      // answers 400 with migrate_to_chat_id. Send there once and log the new
      // id, so TELEGRAM_CHAT_ID can be updated on the server.
      const data = (await response.json().catch(() => null)) as {
        parameters?: { migrate_to_chat_id?: number | string };
      } | null;
      const migrated = data?.parameters?.migrate_to_chat_id;
      if (migrated) {
        console.warn("[doctorBot] chat migrated to a supergroup; set TELEGRAM_CHAT_ID to the new id", {
          newChatId: String(migrated)
        });
        response = await send(String(migrated));
      }
    }
    if (!response.ok) {
      console.warn("[doctorBot] sendMessage failed", { status: response.status });
    }
    return response.ok;
  } catch (error) {
    console.warn("[doctorBot] sendMessage failed", {
      error: error instanceof Error ? error.message : "network error"
    });
    return false;
  }
}

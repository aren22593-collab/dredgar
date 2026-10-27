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

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: body }),
      signal: AbortSignal.timeout(15_000)
    });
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

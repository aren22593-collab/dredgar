import { createHmac } from "node:crypto";
import type { Language } from "@/data/translations";
import { timingSafeEqualStrings } from "@/lib/security/timingSafeCompare";

/**
 * WhatsApp Business Platform (Cloud API by Meta). Messages the clinic starts
 * (reminders, birthday greetings) must use templates approved by Meta; free
 * text is allowed only within 24 hours after the client's last message.
 * Template names and their {{1}}..{{n}} parameters are documented in the
 * setup guide (READINESS_REPORT.md / NIGHT_LOG.md).
 */

export const DEFAULT_WHATSAPP_API_VERSION = "v23.0";

export const whatsappConfig = () => ({
  accessToken: (process.env.WHATSAPP_ACCESS_TOKEN ?? "").trim(),
  phoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID ?? "").trim(),
  apiVersion: (process.env.WHATSAPP_API_VERSION ?? "").trim() || DEFAULT_WHATSAPP_API_VERSION,
  appSecret: (process.env.WHATSAPP_APP_SECRET ?? "").trim(),
  verifyToken: (process.env.WHATSAPP_VERIFY_TOKEN ?? "").trim(),
  templates: {
    reminder: (process.env.WHATSAPP_TEMPLATE_REMINDER ?? "").trim(),
    birthday: (process.env.WHATSAPP_TEMPLATE_BIRTHDAY ?? "").trim(),
    generic: (process.env.WHATSAPP_TEMPLATE_GENERIC ?? "").trim()
  }
});

/**
 * Automatic WhatsApp messages are switched off (decision of November 2026: no
 * Cloud API, no intermediary). WhatsApp is written by hand from the admin
 * ("Write in WhatsApp"). Set WHATSAPP_AUTO_ENABLED=true together with the
 * Cloud API keys only if this decision is ever changed.
 */
export const isWhatsAppAutoEnabled = () => process.env.WHATSAPP_AUTO_ENABLED === "true";

export const isWhatsAppConfigured = () => {
  const { accessToken, phoneNumberId } = whatsappConfig();
  return Boolean(accessToken && phoneNumberId);
};

/**
 * Template language codes per site language, e.g. "hy:hy,ru:ru,en:en"
 * (WHATSAPP_TEMPLATE_LANGUAGES). Meta must have the template in that language.
 */
export function whatsappTemplateLanguage(language: Language): string {
  const configured = (process.env.WHATSAPP_TEMPLATE_LANGUAGES ?? "").trim();
  const map = new Map<string, string>([
    ["hy", "hy"],
    ["ru", "ru"],
    ["en", "en"]
  ]);
  for (const pair of configured.split(",")) {
    const [site, meta] = pair.split(":").map((part) => part?.trim());
    if (site && meta) {
      map.set(site, meta);
    }
  }
  return map.get(language) ?? "en";
}

/** Free-form messages are allowed for 24 hours after the client wrote last. */
export const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;

export const isWhatsAppWindowOpen = (lastInboundAt: string | undefined, now = new Date()) =>
  Boolean(lastInboundAt) && now.getTime() - Date.parse(lastInboundAt!) < WHATSAPP_WINDOW_MS;

/** "+37491123456" -> "37491123456" (the Cloud API takes digits only). */
export const toWhatsAppNumber = (phone: string) => phone.replace(/\D/g, "");

export type WhatsAppSendResult =
  | { success: true; messageId?: string; raw: string }
  | { success: false; error: string; permanent: boolean; raw: string };

async function postMessage(body: Record<string, unknown>): Promise<WhatsAppSendResult> {
  const { accessToken, phoneNumberId, apiVersion } = whatsappConfig();

  if (!accessToken || !phoneNumberId) {
    return { success: false, error: "WhatsApp is not configured", permanent: true, raw: "" };
  }

  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
      signal: AbortSignal.timeout(15_000)
    });
  } catch (error) {
    return {
      success: false,
      error: `WhatsApp API is unreachable: ${error instanceof Error ? error.message : "network error"}`,
      permanent: false,
      raw: ""
    };
  }

  const raw = (await response.text().catch(() => "")).slice(0, 800);
  if (!response.ok) {
    return {
      success: false,
      error: `WhatsApp API answered ${response.status}`,
      // 4xx: wrong template, number not on WhatsApp, outside the 24h window...
      permanent: response.status >= 400 && response.status < 500 && response.status !== 429,
      raw
    };
  }

  let messageId: string | undefined;
  try {
    messageId = (JSON.parse(raw) as { messages?: Array<{ id?: string }> }).messages?.[0]?.id;
  } catch {
    messageId = undefined;
  }
  return { success: true, messageId, raw };
}

export const sendWhatsAppText = (to: string, text: string) =>
  postMessage({ to: toWhatsAppNumber(to), type: "text", text: { body: text } });

/** Free-form message with up to three reply buttons (only inside the 24h window). */
export const sendWhatsAppButtons = (
  to: string,
  text: string,
  buttons: Array<{ id: string; title: string }>
) =>
  postMessage({
    to: toWhatsAppNumber(to),
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: text.slice(0, 1024) },
      action: {
        buttons: buttons.slice(0, 3).map((button) => ({
          type: "reply",
          // Button titles are limited to 20 characters.
          reply: { id: button.id, title: button.title.slice(0, 20) }
        }))
      }
    }
  });

/**
 * An approved template: body parameters fill {{1}}, {{2}}..., and each quick
 * reply button (in template order) gets a payload that comes back in the
 * webhook when the client taps it.
 */
export const sendWhatsAppTemplate = (params: {
  to: string;
  name: string;
  language: Language;
  bodyParameters: string[];
  quickReplyPayloads?: string[];
}) =>
  postMessage({
    to: toWhatsAppNumber(params.to),
    type: "template",
    template: {
      name: params.name,
      language: { code: whatsappTemplateLanguage(params.language) },
      components: [
        {
          type: "body",
          parameters: params.bodyParameters.map((text) => ({ type: "text", text }))
        },
        ...(params.quickReplyPayloads ?? []).map((payload, index) => ({
          type: "button",
          sub_type: "quick_reply",
          index: String(index),
          parameters: [{ type: "payload", payload }]
        }))
      ]
    }
  });

/** Checks X-Hub-Signature-256 ("sha256=<hex HMAC of the raw body with the app secret>"). */
export function isValidWhatsAppSignature(rawBody: string, header: string | null, appSecret: string) {
  if (!appSecret || !header?.startsWith("sha256=")) {
    return false;
  }
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return timingSafeEqualStrings(header.slice("sha256=".length), expected);
}

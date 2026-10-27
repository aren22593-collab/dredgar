import { randomUUID } from "node:crypto";
import type { SmsType } from "@/types/sms";

/**
 * Adapter-based SMS provider layer.
 *
 * A provider only performs low-level delivery. Deciding *whether* it is safe to
 * dispatch (mock vs real, auto-send gate, dedup) lives in smsService — a
 * provider here is intentionally dumb.
 *
 * Providers: "mock" (default, only logs) and "smsgate" (the doctor's Android
 * phone as an SMS gateway). Another provider = a class implementing
 * SmsProvider, wired in resolveSmsProvider(). Secrets come from process.env.
 */

export type SmsPayload = {
  to: string;
  message: string;
  type: SmsType;
  clientId?: string;
  bookingId?: string;
};

export type SmsSendResult =
  | { success: true; providerMessageId?: string; providerResponse?: string }
  | {
      success: false;
      error: string;
      providerResponse?: string;
      /** Retrying will not help (not configured, rejected, unreachable recipient). */
      permanent?: boolean;
    };

export interface SmsProvider {
  readonly name: string;
  /**
   * True only for an adapter that really delivers SMS. While no provider can,
   * the app runs in demo mode: nothing is sent and stubs are never called.
   */
  readonly canDeliver: boolean;
  send(payload: SmsPayload): Promise<SmsSendResult>;
}

/**
 * Development / default provider. Never touches the network — it only logs the
 * message and reports success, so it is always safe to "send".
 */
export class MockSmsProvider implements SmsProvider {
  readonly name = "mock";
  readonly canDeliver = false;

  async send(payload: SmsPayload): Promise<SmsSendResult> {
    console.info("[MockSmsProvider] (not actually sent)", {
      to: payload.to,
      type: payload.type,
      message: payload.message
    });

    return {
      success: true,
      providerMessageId: `mock_${randomUUID()}`,
      providerResponse: "logged by mock provider (no real SMS sent)"
    };
  }
}

/** Default send endpoint of the SMS Gateway for Android cloud server. */
export const SMSGATE_DEFAULT_URL = "https://api.sms-gate.app/3rdparty/v1/messages";

const smsGateConfig = () => ({
  url: (process.env.SMSGATE_URL ?? "").trim() || SMSGATE_DEFAULT_URL,
  username: (process.env.SMSGATE_USERNAME ?? "").trim(),
  password: (process.env.SMSGATE_PASSWORD ?? "").trim()
});

/**
 * SMS from the doctor's own SIM card through "SMS Gateway for Android"
 * (open source, https://sms-gate.app): an app on an Android phone that sends
 * the SMS it receives over its API. Cloud mode (default URL) works without a
 * public IP for the phone; a local or private server URL can be set in
 * SMSGATE_URL. Replies from clients come back through its webhook
 * (/api/sms/webhook). Without SMSGATE_USERNAME / SMSGATE_PASSWORD it cannot
 * deliver, and the app stays in demo mode.
 */
export class SmsGateProvider implements SmsProvider {
  readonly name = "smsgate";

  get canDeliver() {
    const { username, password } = smsGateConfig();
    return Boolean(username && password);
  }

  async send(payload: SmsPayload): Promise<SmsSendResult> {
    const { url, username, password } = smsGateConfig();

    if (!username || !password) {
      return {
        success: false,
        permanent: true,
        error: "SMS gateway is not configured (SMSGATE_USERNAME / SMSGATE_PASSWORD missing)"
      };
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`
        },
        body: JSON.stringify({
          textMessage: { text: payload.message },
          phoneNumbers: [payload.to],
          withDeliveryReport: true
        }),
        signal: AbortSignal.timeout(15_000)
      });
    } catch (error) {
      return {
        success: false,
        error: `SMS gateway is unreachable: ${error instanceof Error ? error.message : "network error"}`
      };
    }

    const text = await response.text().catch(() => "");
    if (!response.ok) {
      return {
        success: false,
        // Wrong credentials or a rejected request will not fix themselves.
        permanent: response.status >= 400 && response.status < 500 && response.status !== 429,
        error: `SMS gateway answered ${response.status}`,
        providerResponse: text.slice(0, 500)
      };
    }

    let id: string | undefined;
    try {
      id = (JSON.parse(text) as { id?: string }).id;
    } catch {
      id = undefined;
    }

    return { success: true, providerMessageId: id, providerResponse: text.slice(0, 500) };
  }
}

export const getSmsProviderName = (): string =>
  (process.env.SMS_PROVIDER ?? "mock").trim().toLowerCase() || "mock";

export const resolveSmsProvider = (): SmsProvider => {
  switch (getSmsProviderName()) {
    // The doctor's SIM through the Android gateway app ("gsm"/"sim" were
    // the earlier names of this path).
    case "smsgate":
    case "gsm":
    case "sim":
      return new SmsGateProvider();
    default:
      return new MockSmsProvider();
  }
};

export const isMockProvider = () => !(resolveSmsProvider() instanceof SmsGateProvider);

/** Demo mode: the configured provider cannot deliver real SMS. */
export const isSmsDemoMode = () => !resolveSmsProvider().canDeliver;

import path from "node:path";
import { withFileLock } from "@/lib/storage/dataFile";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";
import type { Language } from "@/data/translations";
import { normalizePhoneNumber } from "@/lib/phone/armenianPhone";
import { appRepository } from "@/lib/repositories/appRepository";
import { smsRepository } from "@/lib/repositories/smsRepository";
import { getSmsProviderName, isMockProvider, isSmsDemoMode } from "@/lib/sms/providers";
import { DEFAULT_MESSAGE_CHANNEL, channelOf } from "@/lib/messaging/channels";
import {
  automaticChannel,
  channelStatuses,
  getChannelProvider,
  type MessageSendResult
} from "@/lib/messaging/providers";
import { isQuietTime, nextSendableInstant } from "@/lib/scheduler/quietHours";
import { isReminderDue, reminderSlotKey } from "@/lib/scheduler/reminders";
import {
  formatMessageDate,
  formatMessagePrice,
  pickTemplate,
  renderMessage
} from "@/lib/sms/templates";
import { getLocalizedServiceName } from "@/lib/services/serviceName";
import { getClientStats, groupBookingsByClient, resolveClientRules } from "@/lib/clients/clientSegments";
import { clinicToday } from "@/lib/time/clinicTime";
import { addDays } from "@/lib/availability/time";
import { clinicTemplateVariables } from "@/lib/settings/clinicProfile";
import type { AppData, Booking, Client, MessageChannel, Settings } from "@/types/domain";
import type { SmsQueueItem, SmsTemplateVariables, SmsType } from "@/types/sms";

/**
 * Messages to clients: a queue + an append-only log, for every channel (SMS,
 * WhatsApp, Telegram). Texts come from the editable templates in the client's
 * language. Sending is guarded by a safety gate (see isDispatchAllowed), by
 * the quiet hours, and falls back to SMS when another channel cannot reach
 * the client. The scheduler sends what is due (dispatchDueMessages).
 */

const nowIso = () => new Date().toISOString();

/** A failed message is tried this many times in total, then left as failed. */
export const MAX_SEND_ATTEMPTS = 3;
/** Wait before retry N: 5, 10, 20 ... minutes. */
const retryDelayMs = (attempts: number) => 5 * 60 * 1000 * 2 ** Math.max(0, attempts - 1);

/** Types that must never be sent twice for the same booking. */
const dedupeTypes = new Set<SmsType>([
  "booking_confirmation",
  "booking_reminder",
  "booking_cancelled",
  "booking_schedule_change",
  "birthday"
]);

/** Real sending must be switched on on the server (and in the admin). */
const isAutoSendEnvEnabled = () =>
  process.env.MESSAGES_AUTO_SEND_ENABLED === "true" ||
  process.env.SMS_AUTO_SEND_ENABLED === "true";

/**
 * The hard safety gate. Log-only providers (mock SMS, demo WhatsApp /
 * Telegram) never reach anyone, so "sending" through them is always safe. A
 * real provider is used only when it can deliver AND both the environment
 * flag and the admin setting are on.
 */
export const isDispatchAllowed = (
  settings: Settings,
  channel: MessageChannel = DEFAULT_MESSAGE_CHANNEL
): boolean => {
  const provider = getChannelProvider(channel);
  return (
    provider.logOnly ||
    (provider.canDeliver && isAutoSendEnvEnabled() && settings.smsAutoSendEnabled === true)
  );
};

const isDue = (scheduledAt: string) => scheduledAt <= nowIso();

const shouldDispatchNow = (
  type: SmsType,
  scheduledAt: string,
  settings: Settings,
  channel: MessageChannel
): boolean => {
  if (!isDispatchAllowed(settings, channel) || !isDue(scheduledAt)) {
    return false;
  }

  if (type === "booking_reminder") {
    return settings.smsReminderEnabled !== false;
  }

  // Birthday greetings: the morning job decides whether to send them (the
  // automatic greeting switch); a greeting sent by hand always goes.
  return true;
};

const logEntry = (item: SmsQueueItem, channel: MessageChannel) => ({
  queueItemId: item.id,
  type: item.type,
  channel,
  clientId: item.clientId,
  bookingId: item.bookingId,
  phone: item.phone,
  message: item.message
});

// ---------------------------------------------------------------------------
// Clients, language, variables
// ---------------------------------------------------------------------------

export const getClientForBooking = (
  booking: Pick<Booking, "clientId" | "phone">,
  clients: Client[]
): Client | undefined =>
  (booking.clientId ? clients.find((client) => client.id === booking.clientId) : undefined) ??
  clients.find(
    (client) => client.normalizedPhone === booking.phone || client.phone === booking.phone
  );

/** The language messages go out in: the client's, else the booking's, else Armenian. */
export const messageLanguage = (
  client: Pick<Client, "language"> | undefined,
  booking?: Pick<Booking, "language">
): Language => client?.language ?? booking?.language ?? "hy";

export const buildBookingVariables = (
  booking: Booking,
  client: Client | undefined,
  language: Language = messageLanguage(client, booking),
  extra: Partial<SmsTemplateVariables> = {}
): Partial<SmsTemplateVariables> => {
  const services = booking.servicesSnapshot
    .map((service) => getLocalizedServiceName(service, language))
    .filter(Boolean)
    .join(", ");
  const clientName =
    client?.firstName ||
    client?.fullName ||
    `${booking.firstName ?? ""} ${booking.lastName ?? ""}`.trim();

  return {
    clientName,
    phone: booking.phone,
    date: formatMessageDate(booking.date),
    time: booking.startTime,
    services,
    price: formatMessagePrice(booking.totalPrice, language),
    ...extra
  };
};

/** The price of a booking after the client's discount, as the booking window shows it. */
const priceForClient = (booking: Booking, client: Client | undefined, data: AppData) => {
  if (!client) {
    return booking.totalPrice;
  }
  const bookings = groupBookingsByClient(data.clients, data.bookings).get(client.id) ?? [];
  const { discount } = getClientStats(client, bookings, clinicToday(), resolveClientRules(data.settings));
  return Math.round(booking.totalPrice * (1 - (discount?.percent ?? 0) / 100));
};

/** Renders a message type from the stored templates (see renderMessage). */
export async function renderMessageForType(
  type: SmsType,
  variables: Partial<SmsTemplateVariables>,
  options: { language?: Language; channel?: MessageChannel; interactive?: "attendance" } = {}
): Promise<string> {
  const templates = await smsRepository.listTemplates();
  return renderMessage(templates, { type, variables, ...options });
}

// ---------------------------------------------------------------------------
// Queue: enqueue, dispatch, fallback
// ---------------------------------------------------------------------------

export type EnqueueInput = {
  type: SmsType;
  /** The client's preferred channel; "sms" when not given. */
  channel?: MessageChannel;
  phone: string;
  message: string;
  clientId?: string;
  bookingId?: string;
  scheduledAt?: string;
  dedupe?: boolean;
  /** A direct reply to the client's own action: allowed during quiet hours. */
  ignoreQuietHours?: boolean;
  language?: Language;
  variables?: Partial<SmsTemplateVariables>;
  interactive?: "attendance";
  fallbackOf?: string;
};

export type EnqueueResult = {
  status: "dispatched" | "scheduled" | "duplicate" | "skipped";
  item?: SmsQueueItem;
  reason?: string;
};

/**
 * Validate + dedupe + create a queue item, then dispatch immediately when it is
 * both due and safe/allowed. Invalid or empty phone numbers are never sent —
 * they are recorded as a skipped log entry instead.
 */
export async function enqueueSms(input: EnqueueInput, settings?: Settings): Promise<EnqueueResult> {
  const resolvedSettings = settings ?? (await appRepository.getData()).settings;
  const channel = automaticChannel(input.channel ?? DEFAULT_MESSAGE_CHANNEL);
  const normalizedPhone = normalizePhoneNumber(input.phone ?? "");

  if (!normalizedPhone) {
    await smsRepository.appendLog({
      type: input.type,
      channel,
      clientId: input.clientId,
      bookingId: input.bookingId,
      phone: input.phone ?? "",
      message: input.message,
      status: "skipped",
      provider: getChannelProvider(channel).name,
      error: "Invalid or empty phone number"
    });

    return { status: "skipped", reason: "invalid_phone" };
  }

  const dedupe = input.dedupe ?? dedupeTypes.has(input.type);

  if (dedupe && input.bookingId) {
    const queue = await smsRepository.listQueue();
    const existing = queue.find(
      (item) =>
        item.bookingId === input.bookingId &&
        item.type === input.type &&
        !item.fallbackOf &&
        (item.status === "scheduled" || item.status === "sent")
    );

    if (existing) {
      return { status: "duplicate", item: existing };
    }
  }

  const requestedAt = input.scheduledAt ?? nowIso();
  // Nothing goes out at night: an item due during the quiet hours waits for
  // their end, and the queue shows the real sending time.
  const scheduledAt = input.ignoreQuietHours
    ? requestedAt
    : nextSendableInstant(new Date(requestedAt), resolvedSettings).toISOString();
  const item = await smsRepository.createQueueItem({
    type: input.type,
    channel,
    clientId: input.clientId,
    bookingId: input.bookingId,
    phone: normalizedPhone,
    message: input.message,
    scheduledAt,
    status: "scheduled",
    attempts: 0,
    ignoreQuietHours: input.ignoreQuietHours || undefined,
    language: input.language,
    variables: input.variables,
    interactive: input.interactive,
    fallbackOf: input.fallbackOf
  });

  if (shouldDispatchNow(input.type, scheduledAt, resolvedSettings, channel)) {
    const dispatched = await dispatchQueueItem(item.id);
    return { status: "dispatched", item: dispatched ?? item };
  }

  return { status: "scheduled", item };
}

/** After a "will you come?" reminder went out: the booking waits for the answer. */
async function markAttendanceAsked(bookingId: string) {
  await appRepository.updateData((data) => ({
    ...data,
    bookings: data.bookings.map((booking) =>
      booking.id === bookingId && !booking.attendance
        ? { ...booking, attendance: { status: "awaiting", askedAt: nowIso() } }
        : booking
    )
  }));
}

/**
 * Sends the item again as an SMS when its channel could not reach the client
 * (no Telegram connection, not on WhatsApp, the channel failed for good). The
 * SMS is rendered for SMS (with the "reply 1 / 2" line for reminders). Does
 * nothing for SMS itself or an item that already has its fallback.
 */
export async function fallbackToSms(id: string, reason: string): Promise<SmsQueueItem | null> {
  const data = await appRepository.getData();
  const item = data.smsQueue.find((entry) => entry.id === id);

  if (!item || (item.channel ?? DEFAULT_MESSAGE_CHANNEL) === "sms" || item.fallbackItemId) {
    return null;
  }

  const message = item.variables
    ? renderMessage(data.smsTemplates, {
        type: item.type,
        language: item.language,
        variables: item.variables,
        channel: "sms",
        interactive: item.interactive
      })
    : item.message;

  const result = await enqueueSms(
    {
      type: item.type,
      channel: "sms",
      phone: item.phone,
      message,
      clientId: item.clientId,
      bookingId: item.bookingId,
      dedupe: false,
      ignoreQuietHours: item.ignoreQuietHours,
      language: item.language,
      variables: item.variables,
      interactive: item.interactive,
      fallbackOf: item.id
    },
    data.settings
  );

  await smsRepository.updateQueueItem(id, {
    status: item.status === "cancelled" ? "cancelled" : "failed",
    fallbackItemId: result.item?.id,
    nextAttemptAt: undefined,
    lastError: reason
  });

  console.info("[smsService] fell back to SMS", { from: item.channel, reason, itemId: id });
  return result.item ?? null;
}

/**
 * Dispatch a single scheduled/failed queue item through its channel and
 * record the outcome in the item and the log. Never throws. A channel that
 * cannot reach the client falls back to SMS.
 */
export async function dispatchQueueItem(id: string): Promise<SmsQueueItem | null> {
  // One message is sent by one process at a time: the next one sees it as sent.
  return withFileLock(path.join(getStorageDirectory(), "locks", id.replace(/[^\w-]/g, "_")), () => sendQueueItem(id));
}

async function sendQueueItem(id: string): Promise<SmsQueueItem | null> {
  const data = await appRepository.getData();
  const item = data.smsQueue.find((entry) => entry.id === id);

  if (!item) {
    return null;
  }

  if (item.status !== "scheduled" && item.status !== "failed") {
    return item;
  }

  const channel = item.channel ?? DEFAULT_MESSAGE_CHANNEL;
  const provider = getChannelProvider(channel);

  // The client's channel is not connected (demo) but real SMS is: send the
  // SMS instead of only writing the message to the log.
  if (channel !== "sms" && provider.logOnly && getChannelProvider("sms").canDeliver) {
    await fallbackToSms(id, `${channel} is not connected`);
    return smsRepository.getQueueItem(id);
  }

  const client = item.clientId ? data.clients.find((entry) => entry.id === item.clientId) : undefined;
  let result: MessageSendResult;
  try {
    result = await provider.send({
      to: item.phone,
      message: item.message,
      type: item.type,
      clientId: item.clientId,
      bookingId: item.bookingId,
      language: item.language,
      variables: item.variables,
      interactive: item.interactive,
      telegramChatId: client?.telegramChatId,
      whatsappLastInboundAt: client?.whatsappLastInboundAt
    });
  } catch (error) {
    result = {
      success: false,
      error: error instanceof Error ? error.message : "Unknown provider error"
    };
  }

  if (result.success) {
    const updated = await smsRepository.updateQueueItem(id, {
      status: "sent",
      sentAt: nowIso(),
      attempts: item.attempts + 1,
      providerMessageId: result.providerMessageId,
      lastError: undefined,
      nextAttemptAt: undefined
    });

    await smsRepository.appendLog({
      ...logEntry(item, channel),
      status: "sent",
      provider: provider.name,
      providerResponse: result.providerResponse
    });

    // Only channels with answer buttons (Telegram, WhatsApp) wait for an
    // answer; an SMS reminder no longer asks "will you come?".
    if (item.interactive === "attendance" && item.bookingId && channel !== "sms") {
      await markAttendanceAsked(item.bookingId);
    }

    return updated;
  }

  const attempts = item.attempts + 1;
  const finalFailure = result.permanent === true || attempts >= MAX_SEND_ATTEMPTS;
  const updated = await smsRepository.updateQueueItem(id, {
    status: "failed",
    attempts,
    lastError: result.error,
    // The scheduler retries it later, a few times at most.
    nextAttemptAt: finalFailure
      ? undefined
      : new Date(Date.now() + retryDelayMs(attempts)).toISOString()
  });

  await smsRepository.appendLog({
    ...logEntry(item, channel),
    status: "failed",
    provider: provider.name,
    providerResponse: result.providerResponse,
    error: result.error
  });

  if (finalFailure && channel !== "sms") {
    await fallbackToSms(id, result.error);
    return smsRepository.getQueueItem(id);
  }

  return updated;
}

// ---------------------------------------------------------------------------
// Sending to a client
// ---------------------------------------------------------------------------

/**
 * Renders a message type for a client in their language and channel and puts
 * it in the queue (sent at once when allowed). `channel` overrides the
 * client's channel, e.g. to answer in the channel the client wrote from.
 */
/**
 * The stored reminder text (Admin → SMS, "booking_reminder") for one booking,
 * in the client's language, for the doctor to send by hand. The template says
 * "tomorrow"; for a visit on another day that word becomes "today" or the date.
 */
export async function renderManualReminder(booking: Booking): Promise<{ text: string; language: Language }> {
  const data = await appRepository.getData();
  const client = getClientForBooking(booking, data.clients);
  const language = messageLanguage(client, booking);
  const variables = buildBookingVariables(booking, client, language, {
    ...clinicTemplateVariables(data.settings, language),
    price: formatMessagePrice(priceForClient(booking, client, data), language)
  });
  const text = renderMessage(data.smsTemplates, { type: "booking_reminder", language, variables, channel: "sms" });
  return { text: adjustReminderDay(text, booking.date, language), language };
}

const TOMORROW_WORD: Record<Language, RegExp> = {
  hy: /վաղը/,
  ru: /завтра/i,
  en: /tomorrow/i
};

/** "Tomorrow" in a reminder text, made right for a visit on `date` (clinic time). */
export function adjustReminderDay(text: string, date: string, language: Language, now: Date = new Date()): string {
  const today = clinicToday(now);
  if (date === addDays(today, 1)) return text;
  const word = TOMORROW_WORD[language];
  if (!word.test(text)) return text;
  const formatted = formatMessageDate(date);
  const replacement =
    date === today
      ? { hy: "այսօր", ru: "сегодня", en: "today" }[language]
      : { hy: formatMessageDate(date) + ",", ru: formatted, en: `on ${formatted}` }[language];
  return text.replace(word, replacement);
}

export async function sendClientMessage(params: {
  type: SmsType;
  client?: Client;
  booking?: Booking;
  phone?: string;
  channel?: MessageChannel;
  variables?: Partial<SmsTemplateVariables>;
  message?: string;
  interactive?: "attendance";
  ignoreQuietHours?: boolean;
  dedupe?: boolean;
  scheduledAt?: string;
}): Promise<EnqueueResult> {
  const data = await appRepository.getData();
  const client =
    params.client ?? (params.booking ? getClientForBooking(params.booking, data.clients) : undefined);
  // Second line of defence: an offer never goes to someone without consent.
  if (MARKETING_MESSAGE_TYPES.has(params.type)) {
    const current = client ? data.clients.find((item) => item.id === client.id) ?? client : undefined;
    if (!current || !canReceiveMarketing(current)) {
      return { status: "skipped", reason: "no_marketing_consent" };
    }
  }
  const language = messageLanguage(client, params.booking);
  // WhatsApp is manual only: the automatic message goes as SMS (rendered for SMS).
  const channel = automaticChannel(
    params.channel ?? (client ? channelOf(client) : channelOf(params.booking))
  );
  // Clinic name, doctor, phone and address come from Settings, in the client's language.
  const clinic = clinicTemplateVariables(data.settings, language);
  const variables = params.booking
    ? buildBookingVariables(params.booking, client, language, {
        ...clinic,
        price: formatMessagePrice(priceForClient(params.booking, client, data), language),
        ...params.variables
      })
    : {
        clientName: client?.firstName || client?.fullName || "",
        ...clinic,
        ...params.variables
      };
  const message =
    params.message ??
    renderMessage(data.smsTemplates, {
      type: params.type,
      language,
      variables,
      channel,
      interactive: params.interactive
    });

  if (!message.trim()) {
    return { status: "skipped", reason: "empty_message" };
  }

  return enqueueSms(
    {
      type: params.type,
      channel,
      phone: params.phone ?? params.booking?.phone ?? client?.normalizedPhone ?? client?.phone ?? "",
      message,
      clientId: client?.id ?? params.booking?.clientId,
      bookingId: params.booking?.id,
      dedupe: params.dedupe,
      ignoreQuietHours: params.ignoreQuietHours,
      scheduledAt: params.scheduledAt,
      language,
      variables,
      interactive: params.interactive
    },
    data.settings
  );
}

/**
 * Enqueue (and dispatch when allowed) a transactional message for a booking.
 * Used by confirm/cancel/reschedule flows. Never throws.
 */
export async function dispatchBookingSms(params: {
  booking: Booking;
  type: SmsType;
  extraVariables?: Partial<SmsTemplateVariables>;
  dedupe?: boolean;
  ignoreQuietHours?: boolean;
}): Promise<EnqueueResult> {
  try {
    return await sendClientMessage({
      type: params.type,
      booking: params.booking,
      variables: params.extraVariables,
      dedupe: params.dedupe,
      ignoreQuietHours: params.ignoreQuietHours
    });
  } catch (error) {
    console.warn("[smsService] dispatchBookingSms failed", {
      bookingId: params.booking.id,
      type: params.type,
      error: error instanceof Error ? error.message : "Unknown error"
    });
    return { status: "skipped", reason: "error" };
  }
}

// ---------------------------------------------------------------------------
// Scheduler steps
// ---------------------------------------------------------------------------

/**
 * Creates the "will you come?" reminders that are due now (see
 * isReminderDue) and records on each booking which visit time its reminder
 * was for. Sending happens in dispatchDueMessages.
 */
export async function createDueReminders(now: Date = new Date()): Promise<number> {
  const data = await appRepository.getData();
  const due = data.bookings.filter((booking) => isReminderDue(booking, now, data.settings));
  let created = 0;

  for (const booking of due) {
    try {
      // A reminder still waiting for an older time of this visit is dropped,
      // and an answer given for that older time no longer counts.
      await cancelBookingScheduledSms(booking.id, ["booking_reminder"]);
      await appRepository.updateBooking(booking.id, { attendance: undefined });
      const result = await sendClientMessage({
        type: "booking_reminder",
        booking,
        interactive: "attendance",
        scheduledAt: now.toISOString(),
        // booking.reminder is the guard; an earlier reminder for another
        // time of the same visit must not block this one.
        dedupe: false
      });
      await appRepository.updateBooking(booking.id, {
        reminder: {
          slot: reminderSlotKey(booking),
          queueItemId: result.item?.id,
          createdAt: now.toISOString()
        }
      });
      created += 1;
    } catch (error) {
      console.warn("[smsService] reminder creation failed", {
        bookingId: booking.id,
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  }

  return created;
}

/** Whether a queue item may be sent at `now` (time, retries, switches). */
const isReadyToSend = (item: SmsQueueItem, now: Date, settings: Settings) => {
  const nowValue = now.toISOString();
  const due =
    (item.status === "scheduled" && item.scheduledAt <= nowValue) ||
    (item.status === "failed" &&
      item.attempts < MAX_SEND_ATTEMPTS &&
      !item.fallbackItemId &&
      Boolean(item.nextAttemptAt) &&
      item.nextAttemptAt! <= nowValue);

  if (!due) {
    return false;
  }

  if (!item.ignoreQuietHours && isQuietTime(now, settings)) {
    return false;
  }

  if (item.type === "booking_reminder" && settings.smsReminderEnabled === false) {
    return false;
  }

  return isDispatchAllowed(settings, item.channel ?? DEFAULT_MESSAGE_CHANNEL);
};

/**
 * Sends every queue item that is due and allowed: scheduled ones whose time
 * has come and failed ones whose retry time has come. Called by the
 * scheduler; quiet hours and the auto-send safety gate are respected.
 */
export async function dispatchDueMessages(now: Date = new Date()): Promise<number> {
  const { smsQueue, settings } = await appRepository.getData();
  const ready = smsQueue
    .filter((item) => isReadyToSend(item, now, settings))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  let sent = 0;

  for (const item of ready) {
    const result = await dispatchQueueItem(item.id);
    if (result?.status === "sent") {
      sent += 1;
    }
  }

  return sent;
}

/** Cancel still-scheduled queue items for a booking (e.g. after cancel/reschedule). */
export async function cancelBookingScheduledSms(
  bookingId: string,
  types?: SmsType[]
): Promise<number> {
  const queue = await smsRepository.listQueue();
  const toCancel = queue.filter(
    (item) =>
      item.bookingId === bookingId &&
      item.status === "scheduled" &&
      (!types || types.includes(item.type))
  );

  for (const item of toCancel) {
    const channel = item.channel ?? DEFAULT_MESSAGE_CHANNEL;
    await smsRepository.updateQueueItem(item.id, { status: "cancelled" });
    await smsRepository.appendLog({
      ...logEntry(item, channel),
      status: "cancelled",
      provider: getChannelProvider(channel).name
    });
  }

  return toCancel.length;
}

// ---------------------------------------------------------------------------
// Admin queue actions
// ---------------------------------------------------------------------------

export async function cancelQueueItem(id: string): Promise<SmsQueueItem | null> {
  const item = await smsRepository.getQueueItem(id);

  if (!item || (item.status !== "scheduled" && item.status !== "failed")) {
    return item;
  }

  const channel = item.channel ?? DEFAULT_MESSAGE_CHANNEL;
  const updated = await smsRepository.updateQueueItem(id, {
    status: "cancelled",
    nextAttemptAt: undefined
  });
  await smsRepository.appendLog({
    ...logEntry(item, channel),
    status: "cancelled",
    provider: getChannelProvider(channel).name
  });

  return updated;
}

/**
 * Manually dispatch a scheduled/failed item now. Respects the safety gate: with
 * a real provider and auto-send disabled it is not sent (kept scheduled) and a
 * reason is returned. The mock provider always logs.
 */
export async function sendQueueItemNow(
  id: string
): Promise<{ item: SmsQueueItem | null; dispatched: boolean; reason?: string }> {
  const item = await smsRepository.getQueueItem(id);

  if (!item) {
    return { item: null, dispatched: false, reason: "not_found" };
  }

  if (item.status === "sent") {
    return { item, dispatched: false, reason: "already_sent" };
  }

  const settings = (await appRepository.getData()).settings;

  if (!isDispatchAllowed(settings, item.channel ?? DEFAULT_MESSAGE_CHANNEL)) {
    const reset =
      item.status === "cancelled"
        ? await smsRepository.updateQueueItem(id, { status: "scheduled" })
        : item;
    return {
      item: reset,
      dispatched: false,
      reason: isSmsDemoMode() ? "demo_mode" : "auto_send_disabled"
    };
  }

  if (item.status === "cancelled") {
    await smsRepository.updateQueueItem(id, { status: "scheduled" });
  }

  const dispatched = await dispatchQueueItem(id);
  return { item: dispatched, dispatched: dispatched?.status === "sent" };
}

/** Reset a failed/cancelled item to scheduled and try dispatching again. */
export async function resendQueueItem(id: string) {
  const item = await smsRepository.getQueueItem(id);

  if (!item) {
    return { item: null, dispatched: false, reason: "not_found" };
  }

  await smsRepository.updateQueueItem(id, { status: "scheduled", attempts: 0 });
  return sendQueueItemNow(id);
}

// ---------------------------------------------------------------------------
// Manual campaign send (birthday / loyalty / custom to selected clients)
// ---------------------------------------------------------------------------

export type ManualSendResult = {
  total: number;
  dispatched: number;
  scheduled: number;
  skipped: number;
  duplicates: number;
};

/**
 * Offers and greetings only to clients who said yes to them (the checkbox on
 * the site, or the doctor recorded a yes) and are not on the blacklist.
 * Clients from the import were never asked, so they get none until they
 * agree; STOP turns the consent off again.
 */
export const canReceiveMarketing = (
  client: Pick<Client, "isBlacklisted" | "marketingConsent"> & Partial<Pick<Client, "archivedAt">>
) => !client.isBlacklisted && !client.archivedAt && client.marketingConsent === true;

/** Message types that are offers or greetings, not about a booking. */
export const MARKETING_MESSAGE_TYPES: ReadonlySet<SmsType> = new Set<SmsType>(["birthday", "loyalty"]);

export async function sendManualCampaign(params: {
  clientIds: string[];
  type: SmsType;
  templateId?: string;
  customMessage?: string;
  discount?: string;
}): Promise<ManualSendResult> {
  const data: AppData = await appRepository.getData();
  const chosen = params.templateId
    ? data.smsTemplates.find((item) => item.id === params.templateId)
    : undefined;
  const templateType = chosen?.type ?? params.type;
  const hasTemplate = Boolean(chosen ?? pickTemplate(data.smsTemplates, params.type));

  const result: ManualSendResult = { total: 0, dispatched: 0, scheduled: 0, skipped: 0, duplicates: 0 };
  const selected = data.clients.filter((client) => params.clientIds.includes(client.id));

  for (const client of selected) {
    result.total += 1;

    if (!canReceiveMarketing(client)) {
      result.skipped += 1;
      continue;
    }

    const variables: Partial<SmsTemplateVariables> = {
      discount: params.discount ?? "",
      customMessage: params.customMessage ?? ""
    };
    const outcome = await sendClientMessage({
      type: hasTemplate ? templateType : "custom",
      client,
      variables,
      message: hasTemplate ? undefined : (params.customMessage ?? "").trim(),
      // Manual campaigns may legitimately repeat, so no per-booking dedupe.
      dedupe: false
    });

    if (!outcome.item && outcome.status === "skipped") {
      result.skipped += 1;
    } else if (outcome.status === "dispatched") {
      result.dispatched += 1;
    } else if (outcome.status === "scheduled") {
      result.scheduled += 1;
    } else if (outcome.status === "duplicate") {
      result.duplicates += 1;
    } else {
      result.skipped += 1;
    }
  }

  return result;
}

export const smsRuntimeInfo = () => ({
  provider: getSmsProviderName(),
  isMock: isMockProvider(),
  // No provider can really deliver yet: nothing goes to clients.
  demoMode: isSmsDemoMode(),
  autoSendEnv: isAutoSendEnvEnabled(),
  senderPhone: (process.env.SMS_SENDER_PHONE ?? "").trim(),
  defaultCountry: (process.env.SMS_DEFAULT_COUNTRY ?? "AM").trim(),
  defaultCountryCode: (process.env.SMS_DEFAULT_COUNTRY_CODE ?? "+374").trim(),
  // Per-channel connection state for /admin/sms.
  channels: channelStatuses()
});

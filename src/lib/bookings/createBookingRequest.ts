import { randomUUID } from "node:crypto";
import type { Language } from "@/data/translations";
import type { ConsentChange } from "@/lib/clients/consents";
import type { Booking, Client, MessageChannel, TimeSlot } from "@/types/domain";
import {
  assertSlotAvailableInData,
  fetchGoogleBusy
} from "@/lib/availability/getAvailability";
import { addDays } from "@/lib/availability/time";
import {
  assertDateInWindow,
  getPublicBookingWindow
} from "@/lib/availability/bookingWindow";
import { clientsRepository } from "@/lib/repositories/clientsRepository";
import {
  getClientStats,
  groupBookingsByClient,
  resolveClientRules
} from "@/lib/clients/clientSegments";
import { clinicToday } from "@/lib/time/clinicTime";
import { appRepository } from "@/lib/repositories/appRepository";
import { bookingPendingSmsLimiter } from "@/lib/security/rateLimit";
import { sendClientMessage } from "@/lib/sms/smsService";
import { sendBookingRequestMessage } from "@/lib/telegram/sendBookingRequestMessage";
import {
  clientBotConfig,
  createTelegramLinkToken,
  telegramBotLink
} from "@/lib/telegram/clientBot";
import { sideEffectWarner } from "./sideEffects";

export type CreateBookingRequestInput = {
  firstName: string;
  lastName: string;
  /** Father's name (required on the site form). */
  middleName?: string;
  phone: string;
  selectedServiceIds: string[];
  selectedSlot: TimeSlot;
  comment?: string;
  preferredChannel?: MessageChannel;
  language?: Language;
  /** The client ticked "I agree to the processing of my data". */
  dataConsent?: boolean;
  /** Offers and greetings: ticked (true) or not (false). */
  marketingConsent?: boolean;
};

export type CreateBookingRequestResult = {
  booking: Booking;
  warnings: string[];
  /**
   * The client chose Telegram and the clients' bot is set up. The page says
   * "if not connected yet, the link went to your phone by SMS" - the same for
   * every phone, so the answer never tells whether the phone is a patient's.
   */
  telegramLinkSentBySms?: boolean;
};

/** The Telegram link always goes by SMS, so only the phone's owner can connect. */
const telegramLinkSms: Record<Language, string> = {
  hy: "Telegram-ով հիշեցումներ ստանալու համար բացեք՝ {link}",
  ru: "Чтобы получать напоминания в Telegram, откройте: {link}",
  en: "To get your reminders in Telegram, open: {link}"
};

const warnSideEffect = sideEffectWarner("[createBookingRequest]");

export async function createBookingRequest(
  input: CreateBookingRequestInput
): Promise<CreateBookingRequestResult> {
  const { settings } = await appRepository.getData();
  const window = getPublicBookingWindow(settings);
  assertDateInWindow(input.selectedSlot.date, window);
  const slot = input.selectedSlot;
  // Network call, so before the lock; bookings are re-read inside it.
  const googleBusy = await fetchGoogleBusy(settings, slot.date, addDays(slot.date, 1));
  const now = new Date().toISOString();
  const warnings: string[] = [];
  const bookingId = `booking_${randomUUID()}`;
  let booking!: Booking;

  // Check and save in one write on the freshest data: of two simultaneous
  // requests for one slot exactly one gets it, the other gets SLOT_TAKEN.
  await appRepository.updateData((data) => {
    const availability = assertSlotAvailableInData(data, googleBusy, {
      selectedServiceIds: input.selectedServiceIds,
      slot,
      notBefore: window.notBefore
    });

    booking = {
      id: bookingId,
      firstName: input.firstName,
      lastName: input.lastName,
      ...(input.middleName ? { middleName: input.middleName } : {}),
      phone: input.phone,
      selectedServiceIds: input.selectedServiceIds,
      servicesSnapshot: availability.services,
      totalDurationMinutes: availability.totalDurationMinutes,
      totalPrice: availability.totalPrice,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      comment: input.comment,
      preferredChannel: input.preferredChannel,
      language: input.language,
      status: "pending",
      createdAt: now,
      updatedAt: now
    };

    return { ...data, bookings: [booking, ...data.bookings] };
  });

  let savedBooking = booking;
  const telegramLinkSentBySms = input.preferredChannel === "telegram" && Boolean(clientBotConfig().username);

  // The client card is linked after the slot is secured, so a request that
  // lost the race leaves no client record behind.
  try {
    const fullName = `${input.firstName} ${input.lastName}`.trim();
    // Anyone can type any phone on the site. For a phone the clinic already
    // knows, the form must not rename the card, replace the doctor's comment,
    // switch the client to a Telegram chat nobody has proved is theirs, or
    // give offers consent the client never gave. The booking keeps what was typed.
    const existing = await clientsRepository.getClientByPhone(input.phone);
    // The phone's card has another name (e.g. a mother booking for her daughter): the doctor decides.
    const sameName = !existing || sameClientName(existing, input.firstName, input.lastName);
    const unprovenTelegram =
      Boolean(existing) && input.preferredChannel === "telegram" && !existing?.telegramChatId;
    const result = await clientsRepository.upsertClientByPhone({
      fullName: existing ? existing.fullName : fullName,
      firstName: existing ? existing.firstName : input.firstName,
      lastName: existing ? existing.lastName : input.lastName,
      // The father's name fills a card that has none, only when the names match.
      ...(input.middleName && (!existing || (sameName && !existing.middleName)) ? { middleName: input.middleName } : {}),
      phone: input.phone,
      normalizedPhone: input.phone,
      comment: existing ? undefined : input.comment || undefined,
      status: "new",
      isVip: false,
      isBlacklisted: false,
      source: "booking",
      nextBookingDate: slot.date,
      preferredChannel: unprovenTelegram ? undefined : input.preferredChannel,
      // Reminders keep the language the client already gets them in.
      language: existing?.language ?? input.language
    });
    const offersDecided = existing?.marketingConsent !== undefined || Boolean(existing?.marketingOptOutAt);
    const marketingChange =
      input.marketingConsent === undefined || (existing && input.marketingConsent && offersDecided)
        ? undefined
        : input.marketingConsent;
    // Consents go to the client's journal: date, time, "website", policy version.
    // A known client can withdraw offers here; giving them again is for a new card
    // or a client who never decided (otherwise the doctor records it).
    const consentChanges: ConsentChange[] = [
      ...(input.dataConsent ? [{ kind: "data" as const, granted: true }] : []),
      ...(marketingChange !== undefined ? [{ kind: "marketing" as const, granted: marketingChange }] : [])
    ];
    const consented = consentChanges.length
      ? await clientsRepository.addConsents(result.client.id, consentChanges, "website", now)
      : null;
    if (consented) {
      result.client = consented;
    }
    // Never on the page: whoever typed the phone may not own it.
    if (unprovenTelegram || result.client.preferredChannel === "telegram") {
      try {
        await sendTelegramLinkBySms(result.client, result.client.language ?? input.language ?? "hy");
      } catch (error) {
        warnSideEffect(warnings, "Telegram link SMS failed", error, { bookingId: booking.id });
      }
    }
    // The booking keeps the channel the client ends up with (their earlier
    // choice when none was made now).
    const linked = {
      clientId: result.client.id,
      preferredChannel: result.client.preferredChannel ?? "sms"
    } as const;
    const clientFlags = await clientFlagsFor(result.client);
    const nameCheck = sameName ? undefined : ({ cardName: result.client.fullName, status: "pending" } as const);
    savedBooking =
      (await appRepository.updateBooking(booking.id, { ...linked, clientFlags, ...(nameCheck ? { nameCheck } : {}) })) ?? {
        ...savedBooking,
        ...linked,
        clientFlags,
        ...(nameCheck ? { nameCheck } : {})
      };
  } catch (error) {
    warnSideEffect(warnings, "Client upsert from booking failed", error, { bookingId: bookingId });
  }

  try {
    const telegram = await sendBookingRequestMessage(savedBooking);

    try {
      savedBooking =
        (await appRepository.updateBooking(booking.id, {
          telegramChatId: telegram.chatId,
          telegramMessageId: telegram.messageId
        })) ?? savedBooking;
    } catch (error) {
      warnSideEffect(warnings, "Telegram metadata update failed", error, { bookingId: booking.id });
    }
  } catch (error) {
    warnSideEffect(warnings, "Telegram booking notification failed", error, { bookingId: booking.id });
  }

  try {
    if (!bookingPendingSmsLimiter.hit("site").allowed) {
      throw new Error("Too many booking requests this hour; 'request received' not sent");
    }
    // "Request received" answers the client's own action: it may go out at
    // night too.
    await sendClientMessage({
      type: "booking_pending",
      booking: savedBooking,
      ignoreQuietHours: true,
      dedupe: false
    });
  } catch (error) {
    warnSideEffect(warnings, "Pending SMS failed", error, { bookingId: booking.id });
  }

  return { booking: savedBooking, warnings, telegramLinkSentBySms };
}

const comparableName = (value: string | undefined) =>
  (value ?? "").toLocaleLowerCase().replace(/[^\p{L}]+/gu, "");

/** Same first and last name as the card (case, spaces and order ignored). */
export function sameClientName(
  client: Pick<Client, "fullName" | "firstName" | "lastName">,
  firstName: string,
  lastName: string
) {
  const typed = [comparableName(firstName), comparableName(lastName)].sort().join(" ");
  const card =
    client.firstName || client.lastName
      ? [comparableName(client.firstName), comparableName(client.lastName)].sort().join(" ")
      : client.fullName
          .split(/\s+/)
          .map(comparableName)
          .filter(Boolean)
          .slice(0, 2)
          .sort()
          .join(" ");
  return typed === card;
}

/** What the doctor should know about the client before confirming: VIP, blacklist, discount. */
async function clientFlagsFor(client: Client): Promise<Booking["clientFlags"]> {
  const data = await appRepository.getData();
  const bookings = groupBookingsByClient(data.clients, data.bookings).get(client.id) ?? [];
  const stats = getClientStats(client, bookings, clinicToday(), resolveClientRules(data.settings));
  return {
    isVip: stats.isVip,
    isBlacklisted: stats.isBlacklisted,
    discountPercent: stats.discount?.percent,
    discountSource: stats.discount?.source
  };
}

/**
 * A client on Telegram gets a one-time link to the clinic bot (a bot cannot
 * write first), by SMS to the booked phone. Nothing when the bot is not set
 * up or already connected. It counts against the site-wide SMS cap.
 */
async function sendTelegramLinkBySms(client: Client, language: Language): Promise<boolean> {
  if (client.telegramChatId || !clientBotConfig().username) {
    return false;
  }
  if (!bookingPendingSmsLimiter.hit("site").allowed) {
    throw new Error("Too many booking requests this hour; Telegram link SMS not sent");
  }
  const link = await telegramLinkFor(client);
  if (!link) {
    return false;
  }
  const result = await sendClientMessage({
    type: "custom",
    client,
    channel: "sms",
    message: telegramLinkSms[language].replace("{link}", link),
    ignoreQuietHours: true
  });
  return result.status !== "skipped";
}

async function telegramLinkFor(client: Client): Promise<string | undefined> {
  const token = client.telegramLinkToken ?? createTelegramLinkToken();
  if (!client.telegramLinkToken) {
    await clientsRepository.updateClient(client.id, { telegramLinkToken: token });
  }
  return telegramBotLink(token);
}

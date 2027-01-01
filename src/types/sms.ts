import type { Language } from "@/data/translations";
import type { MessageChannel } from "@/types/domain";

/**
 * SMS domain types for the Dr. Edgar CRM.
 *
 * The system is queue + log based:
 *  - templates define reusable message bodies with {{variables}}
 *  - queue items represent messages that are scheduled / sent / failed
 *  - logs are an append-only archive of every dispatch attempt
 *
 * Real sending is adapter-based (see src/lib/sms/providers.ts) and is only
 * performed when it is explicitly safe to do so (mock provider, or a real
 * provider with auto-send enabled). See src/lib/sms/smsService.ts.
 */

export type SmsType =
  | "booking_pending"
  | "booking_confirmation"
  | "booking_reminder"
  | "booking_cancelled"
  | "booking_rescheduled"
  | "booking_reschedule_offer"
  /** Not sent alone: the "reply 1 / 2" line added to an SMS reminder. */
  | "attendance_reply_hint"
  | "attendance_confirmed"
  | "attendance_ask_reason"
  | "attendance_reason_thanks"
  | "telegram_linked"
  /** The client bot was opened without a booking link (language unknown: all three are sent). */
  | "telegram_start_help"
  | "birthday"
  | "loyalty"
  | "marketing_stopped"
  /** Answer to a free-text SMS from a client: the booking link (at most once a day per number). */
  | "sms_auto_reply"
  /** A message the doctor wrote to a group of clients (Clients page). */
  | "group_message"
  /** The doctor changed the hours of the visit's day: the visit is cancelled, please rebook. */
  | "booking_schedule_change"
  | "custom";

export type SmsStatus = "scheduled" | "sent" | "failed" | "cancelled" | "skipped";

/** Variables that can be interpolated into a template body via {{name}}. */
export type SmsTemplateVariables = {
  clientName: string;
  phone: string;
  date: string;
  time: string;
  services: string;
  /** The booking's price after the client's discount as a sentence ("Price: 60,000 AMD."); empty when it is 0. */
  price: string;
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  clinicAddress: string;
  /** Google Maps link to the clinic address. */
  mapsLink: string;
  /** Link to the booking form on the site (empty without PUBLIC_SITE_URL). */
  bookingLink: string;
  discount: string;
  customMessage: string;
  /** Birthday discount: last day it can be used. */
  validUntil: string;
  /** Offered times, one per line. */
  options: string;
  /** SMS only: how to answer a reminder ("Reply 1 / 2"); empty for buttons. */
  replyHint: string;
};

export type SmsTemplate = {
  id: string;
  type: SmsType;
  name: string;
  language: Language;
  body: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  /** Version of the starting text this row has (see TEMPLATE_REVISIONS); missing = 1. */
  revision?: number;
};

export type SmsQueueItem = {
  id: string;
  type: SmsType;
  /** Channel the message goes out through; "sms" for items created before channels. */
  channel?: MessageChannel;
  clientId?: string;
  bookingId?: string;
  phone: string;
  message: string;
  scheduledAt: string;
  status: SmsStatus;
  attempts: number;
  lastError?: string;
  providerMessageId?: string;
  /** A reply to something the client just did: may go out during quiet hours. */
  ignoreQuietHours?: boolean;
  /** Language and variables the text was rendered from (re-rendered for an SMS fallback). */
  language?: Language;
  variables?: Partial<SmsTemplateVariables>;
  /** "attendance": the reminder asks "will you come?" (buttons or a 1/2 reply). */
  interactive?: "attendance";
  /** This SMS replaces the item `fallbackOf` that could not be delivered. */
  fallbackOf?: string;
  /** The SMS that replaced this item after it could not be delivered. */
  fallbackItemId?: string;
  /** After a failed attempt: not retried before this instant (UTC ISO). */
  nextAttemptAt?: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
};

export type SmsLog = {
  id: string;
  queueItemId?: string;
  type: SmsType;
  channel?: MessageChannel;
  clientId?: string;
  bookingId?: string;
  phone: string;
  message: string;
  status: SmsStatus;
  provider: string;
  providerResponse?: string;
  error?: string;
  createdAt: string;
};

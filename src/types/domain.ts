import type { Language } from "@/data/translations";
import type { SmsLog, SmsQueueItem, SmsTemplate } from "@/types/sms";

export type LocalizedText = Record<Language, string>;

/** Where a client prefers to receive reminders and other messages. */
export type MessageChannel = "sms" | "whatsapp" | "telegram";

/** A treatment category (Admin → Services); `id` is what services keep in `category`. */
export type ServiceCategory = {
  id: string;
  name: LocalizedText;
};

export type Service = {
  id: string;
  category: string;
  name: LocalizedText;
  description: LocalizedText;
  durationMinutes: number;
  price: number;
  active: boolean;
};

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "reschedule_requested"
  | "completed"
  | "no_show";

export type TimeSlot = {
  date: string;
  startTime: string;
  endTime: string;
};

export type RescheduleOption = TimeSlot & {
  id: string;
};

export type Booking = {
  id: string;
  clientId?: string;
  firstName: string;
  lastName: string;
  /** Father's name (հայրանուն), asked on the site since Jan 2027. */
  middleName?: string;
  phone: string;
  /**
   * A website booking whose phone belongs to a card with ANOTHER name (e.g. a
   * mother booking for her daughter): the doctor says whether it is the same
   * person. The booking always keeps the name typed on the site.
   */
  nameCheck?: { cardName: string; status: "pending" | "same" | "other" };
  selectedServiceIds: string[];
  servicesSnapshot: Service[];
  totalDurationMinutes: number;
  totalPrice: number;
  date: string;
  startTime: string;
  endTime: string;
  comment?: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  cancelledAt?: string;
  completedAt?: string;
  /** When the doctor marked the visit as "client did not come". */
  noShowAt?: string;
  /** The doctor deleted this finished booking from the calendar; it stays in Bookings and in the client's card. */
  hiddenFromCalendar?: boolean;
  googleCalendarEventId?: string;
  /**
   * The doctor deleted this visit's event in Google Calendar: the app does not
   * create it again (no tug of war); the booking itself stays as it is.
   */
  googleEventRemovedAt?: string;
  telegramMessageId?: string;
  telegramChatId?: string;
  rescheduleOptions?: RescheduleOption[];
  /** The client's preferred channel when the booking was made (changed together with the client). */
  preferredChannel?: MessageChannel;
  /** Language the client used on the site (messages are sent in it). */
  language?: Language;
  /** Who cancelled and why ("client" when they answered "I can't come"). */
  cancelledBy?: "client" | "doctor";
  /** Cancelled because the doctor changed this day's hours (the client was asked to rebook). */
  scheduleChangeAt?: string;
  cancellationReason?: string;
  /** The client's answer to the "will you come?" reminder. */
  attendance?: BookingAttendance;
  /** VIP / blacklist / discount of the client when the request came in (for the doctor's bot). */
  clientFlags?: {
    isVip: boolean;
    isBlacklisted: boolean;
    discountPercent?: number;
    discountSource?: "manual" | "vip" | "birthday";
  };
  /**
   * The reminder created for this visit. `slot` is the date and time it was
   * made for ("YYYY-MM-DD HH:MM"): after a reschedule it no longer matches,
   * so a new reminder is created for the new time.
   */
  reminder?: {
    slot: string;
    queueItemId?: string;
    createdAt: string;
  };
};

/**
 * What an anonymous visitor is allowed to learn about the booking they just
 * created. Deliberately a whitelist: the full Booking carries telegramChatId,
 * telegramMessageId, googleCalendarEventId, clientId and the internal booking
 * id, none of which belong in a public response.
 */
export type AttendanceStatus =
  /** Asked, no answer yet. */
  | "awaiting"
  | "confirmed"
  | "declined"
  /** No answer by the morning of the visit. */
  | "no_response";

export type BookingAttendance = {
  status: AttendanceStatus;
  askedAt: string;
  answeredAt?: string;
  /** Channel the answer came from. */
  channel?: MessageChannel;
  /** "I can't come" - when the reason was asked and what the client wrote. */
  reasonAskedAt?: string;
  reason?: string;
  reasonAt?: string;
};

export type PublicBookingConfirmation = {
  /** Short human-quotable code derived from the booking id. */
  reference: string;
  status: BookingStatus;
  date: string;
  startTime: string;
  endTime: string;
  /** Names of the booked services, in every supported language. */
  services: LocalizedText[];
  /** The client chose Telegram: if not connected yet, the link was sent to the phone by SMS. */
  telegramLinkSentBySms?: boolean;
};

export type ClientStatus =
  | "active"
  | "sleeping"
  | "lost"
  | "new"
  | "vip"
  | "blacklist"
  | "inactive";

export type Client = {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  /** Father's name (հայրանուն): typed by the doctor or taken from a website booking. */
  middleName?: string;
  phone: string;
  normalizedPhone: string;
  comment?: string;
  notes?: string;
  balance?: number;
  discount?: number;
  birthDate?: string;
  email?: string;
  address?: string;
  status: ClientStatus;
  isVip: boolean;
  isBlacklisted: boolean;
  source?: string;
  visitsCount?: number;
  lastVisitDate?: string;
  nextBookingDate?: string;
  /** Preferred message channel; "sms" when never chosen. */
  preferredChannel?: MessageChannel;
  /** Language of the client's messages; "hy" when unknown. */
  language?: Language;
  /** Chat with the clinic's client bot, set when the client opened the bot link. */
  telegramChatId?: string;
  /** One-time code in the bot link (t.me/<bot>?start=<code>) until it is used. */
  telegramLinkToken?: string;
  /** Last message from the client on WhatsApp: free text is allowed for 24 hours after it. */
  whatsappLastInboundAt?: string;
  /**
   * Offers and greetings: true = agreed (checkbox on the site), false =
   * refused or wrote STOP, undefined = not asked (imported clients).
   */
  marketingConsent?: boolean;
  /** When the client wrote STOP (or the doctor switched offers off). */
  marketingOptOutAt?: string;
  /** Consent to data processing given on the site: when, and which policy version. */
  dataConsentAt?: string;
  dataConsentVersion?: string;
  /** Consent to before/after photos in the card (given in the clinic, recorded by the doctor). */
  photosConsent?: boolean;
  /** SEPARATE consent to show the client's photos in the public portfolio. */
  portfolioConsent?: boolean;
  /**
   * Every consent given or withdrawn: what, yes/no, when, through which
   * channel and under which version of the privacy policy. Append-only;
   * the fields above are the current state.
   */
  consents?: ConsentRecord[];
  /** VIP / blacklist: "auto" follows the rules in the settings, "on"/"off" is the doctor's choice. */
  vipMode?: ClientFlagMode;
  blacklistMode?: ClientFlagMode;
  /** Birthday discount given by the greeting (percent, usable until validUntil). */
  birthdayGift?: { year: number; percent: number; validUntil: string };
  /**
   * Removed from the lists by the doctor (soft delete): hidden everywhere,
   * gets no messages, and can be restored from the "Archive" tab.
   */
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type ClientFlagMode = "auto" | "on" | "off";

/** data = processing of personal and health data; marketing = offers and greetings. */
export type ConsentKind = "data" | "marketing" | "photos" | "portfolio";
/** website = booking form; clinic = recorded by the doctor; sms/telegram/whatsapp = a STOP reply. */
export type ConsentChannel = "website" | "clinic" | "sms" | "telegram" | "whatsapp";

export type ConsentRecord = {
  kind: ConsentKind;
  granted: boolean;
  at: string;
  channel: ConsentChannel;
  /** PRIVACY_POLICY_VERSION in force when the consent was given or withdrawn. */
  policyVersion: string;
};

/**
 * Client groups and discounts, set in the admin settings. Segments: "new"
 * (created within newClientDays, at most one visit), "active" (a visit within
 * activeDays or an upcoming booking), "sleeping", "lost" (no visit for more
 * than lostDays). VIP and blacklist can also follow these rules.
 */
export type ClientRules = {
  newClientDays: number;
  activeDays: number;
  lostDays: number;
  vipAuto: boolean;
  /** Completed visits that make a client VIP (0 = not used). */
  vipMinVisits: number;
  /** Total spent, AMD, that makes a client VIP (0 = not used). */
  vipMinSpent: number;
  vipDiscountPercent: number;
  blacklistAuto: boolean;
  /** "Did not come" visits that put a client on the blacklist. */
  blacklistNoShows: number;
  birthdayDiscountPercent: number;
  /** How many days the birthday discount can be used, from the birthday. */
  birthdayDiscountDays: number;
  /** Clients without a visit for longer than this many years are marked for review (data retention). */
  retentionYears: number;
};

export type ClientProcedureUnit = "ml" | "g" | "unit" | "other";

export type ClientProcedureRecord = {
  id: string;
  clientId: string;
  date: string;
  serviceName: string;
  serviceId?: string;
  preparationName?: string;
  preparationType?: string;
  amount?: string;
  unit?: ClientProcedureUnit;
  area?: string;
  price?: number;
  /** What the client paid for this visit, AMD. */
  paid?: number;
  /** What is still owed for this very visit, AMD (0 or empty = nothing). */
  debt?: number;
  currency?: "AMD";
  doctorNotes?: string;
  comment?: string;
  bookingId?: string;
  createdAt: string;
  updatedAt: string;
};

export type ClientNote = {
  id: string;
  clientId: string;
  text: string;
  author?: string;
  pinned: boolean;
  date: string;
  createdAt: string;
  updatedAt: string;
};

export type ClientPhotoCategory = "before" | "after" | "document" | "other";

export type ClientPhoto = {
  id: string;
  clientId: string;
  url: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  category: ClientPhotoCategory;
  procedureId?: string;
  bookingId?: string;
  date: string;
  comment?: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkingHours = {
  dayOfWeek: number;
  enabled: boolean;
  startTime: string;
  endTime: string;
  breaks: Array<{
    startTime: string;
    endTime: string;
  }>;
};

/**
 * An event the doctor has in Google Calendar (not one the app created),
 * mirrored by the sync (lib/google/calendarSync.ts). `slots` are its pieces in
 * clinic wall-clock time, one per day it touches. Busy events block booking
 * time; "free" ones (all-day events are free by default) are shown as notes.
 * Private: never part of the public site data.
 */
export type GoogleCalendarEvent = {
  id: string;
  summary: string;
  description?: string;
  allDay: boolean;
  busy: boolean;
  slots: TimeSlot[];
  htmlLink?: string;
  updated?: string;
  /** One occurrence of a repeating event: changing it from the admin changes only this occurrence. */
  recurring?: boolean;
};

/**
 * One date with other hours than the weekly schedule (or a day off), set in
 * the calendar. Replaces that weekday's WorkingHours for this date only.
 * `reason` is private (never on the public site).
 */
export type DayOverride = {
  date: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  breaks: Array<{
    startTime: string;
    endTime: string;
  }>;
  reason?: string;
  updatedAt: string;
};

/**
 * The doctor's private note in the calendar: for a whole day (no times) or
 * a time range. Never shown to clients and never blocks booking time.
 */
export type CalendarNote = {
  id: string;
  date: string;
  startTime?: string;
  endTime?: string;
  text: string;
  createdAt: string;
  updatedAt: string;
};

export type BlockedTime = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string;
};

export type PortfolioItem = {
  id: string;
  imageUrl: string;
  title: LocalizedText;
  order: number;
  active: boolean;
  /**
   * Who is in the picture: "client" (clientId, who must have given the
   * separate portfolio consent) or "no_client" (interior, equipment, the
   * doctor). Older items have neither until they are edited.
   */
  subject?: "client" | "no_client";
  clientId?: string;
  /** Procedure category (a services.ts category key), for the admin filters. */
  category?: string;
  /** The procedure in the picture, when the doctor picked one. */
  serviceId?: string;
  /** Date of the photo or procedure (YYYY-MM-DD); new items default to the upload day. */
  date?: string;
};

/** The clinic's identity, edited in Settings (see lib/settings/clinicProfile.ts). */
export type ClinicProfile = {
  /** Clinic / brand name: site header and footer, {{clinicName}} in messages. */
  name: LocalizedText;
  /** How the doctor is called: the main heading, {{doctorName}} in messages. */
  doctorName: LocalizedText;
  specialization: LocalizedText;
  address: LocalizedText;
  facebookUrl: string;
};

/** The site's "About me" section, edited in Settings (see lib/settings/aboutSection.ts). */
export type AboutSection = {
  title: LocalizedText;
  /** Empty in a language: that paragraph is not shown. */
  body: LocalizedText;
  note: LocalizedText;
  /** Short highlights ("15+ years of experience"); the doctor adds and removes them. */
  stats: LocalizedText[];
};

export type Settings = {
  /** Old single-language address; clinic.address replaces it (kept as a fallback). */
  address?: string;
  phone: string;
  instagramUrl: string;
  clinic?: Partial<ClinicProfile>;
  googleCalendarId?: string;
  /**
   * A separate Google calendar for the bookings, so they get their own colour in
   * Apple Calendar (one colour per calendar). Empty = the main calendar.
   */
  googleBookingsCalendarId?: string;
  telegramChatId?: string;
  googleCalendarEnabled: boolean;
  bookingHorizonDays: number;
  /**
   * Minimum notice for a client booking, in minutes: slots starting earlier
   * than now + this value are not offered. Missing means the default (60).
   */
  minBookingLeadMinutes?: number;
  aboutDoctor: LocalizedText;
  /** Title, texts and highlights of "About me" (the main text is aboutDoctor). */
  aboutSection?: AboutSection;
  /** Treatment categories in the doctor's order (missing = the starting list). */
  serviceCategories?: ServiceCategory[];
  /**
   * SMS controls. Auto-send is a hard safety gate: with a real provider no SMS
   * is dispatched unless smsAutoSendEnabled is true (the mock provider only
   * logs, so it is always safe). Reminders/birthday have their own toggles.
   */
  smsAutoSendEnabled?: boolean;
  smsReminderEnabled?: boolean;
  smsReminderOffsets?: number[];
  smsBirthdayAutoSendEnabled?: boolean;
  /** Client groups, VIP / blacklist rules and discounts (defaults in DEFAULT_CLIENT_RULES). */
  clientRules?: Partial<ClientRules>;
  /** Clinic time (HH:MM) the reminder goes out, smsReminderOffsets[0] days before. Default 18:00. */
  reminderTime?: string;
  /** When the "already reminded" marks of the Bumpix-imported bookings were taken off (once, Jan 2, 2027). */
  importedReminderMarksReleasedAt?: string;
  /** No messages to clients from quietHoursStart to quietHoursEnd (clinic time). Default 21:00-09:00. */
  quietHoursStart?: string;
  quietHoursEnd?: string;
};

/** What the in-process scheduler has already done, so a restart does not repeat it. */
export type SchedulerState = {
  /** Clinic date of the last morning run (summaries, birthdays, "no answer" marks). */
  lastMorningRunDate?: string;
  /** Normalized phone -> when it last got the SMS auto-reply (kept for 24 hours). */
  smsAutoReplyAt?: Record<string, string>;
  /** Google Calendar sync: last success, last failure (shown in the admin calendar). */
  googleSync?: {
    lastSyncAt?: string;
    lastErrorAt?: string;
    lastError?: string;
    eventCount?: number;
    /** The calendar synced last; another one means the clinic moved to a new calendar. */
    calendarId?: string;
  };
};

export type PublicSettings = Pick<
  Settings,
  "phone" | "instagramUrl" | "aboutDoctor" | "bookingHorizonDays"
> & {
  clinic: ClinicProfile;
  aboutSection?: AboutSection;
  /** Treatment categories with their names (always filled: the starting list until the doctor edits it). */
  serviceCategories?: ServiceCategory[];
  /** For the privacy policy: years without visits before the data is reviewed. */
  retentionYears: number;
};

/** A photo, an uploaded video or a YouTube video inside a blog post, with a caption under it. */
export type BlogMedia = {
  id: string;
  kind: "image" | "video" | "youtube";
  /** Image: /media/portfolio/..., video: /media/blog/..., YouTube: the 11-character video id. */
  src: string;
  /** Any language may be empty. */
  caption: LocalizedText;
};

/** A blog post the doctor writes in the admin (/admin/blog), shown on /blog. */
export type BlogPost = {
  id: string;
  /** Any language may be empty: the site shows the visitor's language, else another one. */
  title: LocalizedText;
  body: LocalizedText;
  /** Optional photo (uploaded like portfolio photos, served from /media/portfolio/). */
  imageUrl?: string;
  /** Photos and videos under the text, each with its caption. */
  media?: BlogMedia[];
  published: boolean;
  /** Brought from the doctor's Instagram (as a hidden draft): the post there. */
  instagramId?: string;
  instagramUrl?: string;
  /** The date shown on the post (YYYY-MM-DD). */
  date: string;
  createdAt: string;
  updatedAt: string;
};

export type AppData = {
  services: Service[];
  bookings: Booking[];
  clients: Client[];
  /** Missing in data files from before the blog. */
  blogPosts?: BlogPost[];
  clientProcedureRecords: ClientProcedureRecord[];
  clientNotes: ClientNote[];
  clientPhotos: ClientPhoto[];
  workingHours: WorkingHours[];
  blockedTimes: BlockedTime[];
  /** Dates with other hours or a day off (see DayOverride). */
  dayOverrides: DayOverride[];
  /** Private calendar notes (see CalendarNote). */
  calendarNotes: CalendarNote[];
  /** The doctor's own Google Calendar events (see GoogleCalendarEvent). */
  googleEvents: GoogleCalendarEvent[];
  portfolio: PortfolioItem[];
  settings: Settings;
  smsTemplates: SmsTemplate[];
  smsQueue: SmsQueueItem[];
  smsLogs: SmsLog[];
  schedulerState: SchedulerState;
};

export type PublicSiteData = Pick<
  AppData,
  "services" | "workingHours" | "blockedTimes" | "portfolio"
> & {
  /** Per-date hours and days off (without the private reason). */
  dayOverrides?: Array<Omit<DayOverride, "reason" | "updatedAt">>;
  settings: PublicSettings;
  /** Today in the clinic zone, decided by the server (YYYY-MM-DD). */
  today?: string;
  /** Telegram can be chosen on the form only when the clients' bot is set up. */
  telegramAvailable?: boolean;
};

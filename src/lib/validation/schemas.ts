import { z } from "zod";
import {
  PHONE_ERROR,
  normalizeEnteredPhone
} from "@/lib/phone/armenianPhone";
import { fillLocalizedText } from "@/lib/services/serviceCategories";

export const localizedTextSchema = z.object({
  hy: z.string().min(1),
  ru: z.string().min(1),
  en: z.string().min(1)
});

export const phoneSchema = z
  .string()
  .trim()
  .transform((phone, context) => {
    const normalizedPhone = normalizeEnteredPhone(phone);

    if (!normalizedPhone) {
      context.addIssue({
        code: "custom",
        message: PHONE_ERROR
      });
      return z.NEVER;
    }

    return normalizedPhone;
  });

/**
 * Messages of schedule/time issues double as API error codes (see
 * errorResponse), so the admin panel can say exactly what is wrong.
 */
export const scheduleIssue = {
  invalidTime: "invalid_time",
  invalidDate: "invalid_date",
  rangeInvalid: "time_range_invalid",
  breakOutsideHours: "break_outside_hours",
  breaksOverlap: "breaks_overlap",
  duplicateDay: "duplicate_day",
  blockedTimesOverlap: "blocked_times_overlap"
} as const;

/** Wall-clock time 00:00-23:59. */
export const clockTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, scheduleIssue.invalidTime);

const isRealDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

/** Calendar date YYYY-MM-DD that actually exists (no 2026-02-31). */
export const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, scheduleIssue.invalidDate)
  .refine(isRealDate, scheduleIssue.invalidDate);

const toMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Adds a time_range_invalid issue unless startTime < endTime. */
const requireStartBeforeEnd = <T extends { startTime: string; endTime: string }>(
  value: T,
  context: z.RefinementCtx
) => {
  if (value.startTime >= value.endTime) {
    context.addIssue({
      code: "custom",
      message: scheduleIssue.rangeInvalid,
      path: ["endTime"]
    });
  }
};

const timeRangeShape = {
  startTime: clockTimeSchema,
  endTime: clockTimeSchema
};

const overlaps = (
  first: { startTime: string; endTime: string },
  second: { startTime: string; endTime: string }
) =>
  toMinutes(first.startTime) < toMinutes(second.endTime) &&
  toMinutes(second.startTime) < toMinutes(first.endTime);

export const timeSlotSchema = z
  .object({ date: dateKeySchema, ...timeRangeShape })
  .superRefine(requireStartBeforeEnd);

export const availabilityRequestSchema = z.object({
  selectedServiceIds: z.array(z.string().min(1)).min(1),
  dateFrom: dateKeySchema,
  daysAhead: z.number().int().min(1).max(120).optional(),
  // The booking calendar asks for every free time of the whole booking window.
  limit: z.number().int().min(1).max(2000).optional()
});

export const messageChannelSchema = z.enum(["sms", "whatsapp", "telegram"]);

export const bookingRequestSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  // Required on the form; optional here so older callers of the API keep working.
  middleName: z.string().trim().max(100).optional(),
  phone: phoneSchema,
  selectedServiceIds: z.array(z.string().min(1).max(100)).min(1).max(20),
  selectedSlot: timeSlotSchema,
  comment: z.string().trim().max(1000).optional().default(""),
  // Optional so older clients of the API keep working; an existing client's
  // channel is only changed by an explicit choice.
  preferredChannel: messageChannelSchema.optional(),
  // Language of the site at booking time: messages go out in it.
  language: z.enum(["hy", "ru", "en"]).optional(),
  // Consent to data processing is required (the checkbox on the form);
  // offers and greetings are a separate, optional choice.
  dataConsent: z.literal(true, { message: "consent_required" }),
  marketingConsent: z.boolean().optional()
});

/** A text the doctor may type in one language only (the others are then filled from it). */
const nameInSomeLanguageSchema = (max: number) =>
  z
    .object({
      hy: z.string().trim().max(max).default(""),
      ru: z.string().trim().max(max).default(""),
      en: z.string().trim().max(max).default("")
    })
    .refine((name) => Boolean(name.hy || name.ru || name.en), { message: "name_required" })
    .transform(fillLocalizedText);

export const serviceSchema = z.object({
  id: z.string().min(1),
  category: z.string().trim().min(1).max(40),
  name: nameInSomeLanguageSchema(160),
  // The description may be left empty.
  description: z.object({
    hy: z.string().trim().max(2000).default(""),
    ru: z.string().trim().max(2000).default(""),
    en: z.string().trim().max(2000).default("")
  }),
  durationMinutes: z.number().int().min(5).max(600),
  price: z.number().int().min(0),
  active: z.boolean()
});

/** Admin → Services: the categories, in order (a new one gets an id like "cat-x1y2z3"). */
export const serviceCategoriesSchema = z
  .array(
    z.object({
      id: z.string().trim().regex(/^[a-z0-9_-]{1,40}$/),
      name: nameInSomeLanguageSchema(60)
    })
  )
  .min(1)
  .max(60)
  .refine((list) => new Set(list.map((item) => item.id)).size === list.length, { message: "duplicate_category" });

/** Removed category id → the category its treatments and works move to. */
export const categoryMovesSchema = z
  .record(z.string().regex(/^[a-z0-9_-]{1,40}$/), z.string().regex(/^[a-z0-9_-]{1,40}$/))
  .optional()
  .default({});

/** Start before end; breaks inside the hours and not overlapping each other. */
const checkDayHours = (
  day: { startTime: string; endTime: string; breaks: Array<{ startTime: string; endTime: string }> },
  context: z.RefinementCtx
) => {
  requireStartBeforeEnd(day, context);

  day.breaks.forEach((breakTime, index) => {
    if (breakTime.startTime < day.startTime || breakTime.endTime > day.endTime) {
      context.addIssue({
        code: "custom",
        message: scheduleIssue.breakOutsideHours,
        path: ["breaks", index]
      });
    }

    day.breaks.slice(0, index).forEach((earlier) => {
      if (overlaps(earlier, breakTime)) {
        context.addIssue({
          code: "custom",
          message: scheduleIssue.breaksOverlap,
          path: ["breaks", index]
        });
      }
    });
  });
};

const breaksShape = z
  .array(z.object(timeRangeShape).superRefine(requireStartBeforeEnd))
  .max(10);

export const workingHoursSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    enabled: z.boolean(),
    ...timeRangeShape,
    breaks: breaksShape
  })
  .superRefine(checkDayHours);

/** Calendar: a day off or other hours on one date (null = back to the weekly schedule). */
export const dayPlanSchema = z.object({
  date: dateKeySchema,
  hours: z
    .object({
      enabled: z.boolean(),
      ...timeRangeShape,
      breaks: breaksShape,
      reason: z.string().trim().max(200).optional()
    })
    .superRefine((day, context) => {
      if (day.enabled) {
        checkDayHours(day, context);
      }
    })
    .nullable(),
  confirmedBookingIds: z.array(z.string().min(1).max(200)).max(500).default([]),
  notify: z.boolean().optional()
});

/** Calendar: the doctor's private note, for the whole day or a time range. */
export const calendarNoteSchema = z
  .object({
    date: dateKeySchema,
    text: z.string().trim().min(1).max(1000),
    startTime: clockTimeSchema.optional(),
    endTime: clockTimeSchema.optional()
  })
  .superRefine((note, context) => {
    if (Boolean(note.startTime) !== Boolean(note.endTime)) {
      context.addIssue({ code: "custom", message: scheduleIssue.rangeInvalid, path: ["endTime"] });
    } else if (note.startTime && note.endTime) {
      requireStartBeforeEnd({ startTime: note.startTime, endTime: note.endTime }, context);
    }
  });

export const blockedTimeSchema = z
  .object({
    id: z.string().min(1),
    date: dateKeySchema,
    ...timeRangeShape,
    reason: z.string().optional()
  })
  .superRefine(requireStartBeforeEnd);

export const scheduleSchema = z
  .object({
    workingHours: z.array(workingHoursSchema),
    blockedTimes: z.array(blockedTimeSchema)
  })
  .superRefine((schedule, context) => {
    const seenDays = new Set<number>();

    schedule.workingHours.forEach((day, index) => {
      if (seenDays.has(day.dayOfWeek)) {
        context.addIssue({
          code: "custom",
          message: scheduleIssue.duplicateDay,
          path: ["workingHours", index, "dayOfWeek"]
        });
      }
      seenDays.add(day.dayOfWeek);
    });

    // Overlapping (or duplicated) blocked intervals on one date.
    schedule.blockedTimes.forEach((blocked, index) => {
      const clash = schedule.blockedTimes
        .slice(0, index)
        .some((earlier) => earlier.date === blocked.date && overlaps(earlier, blocked));

      if (clash) {
        context.addIssue({
          code: "custom",
          message: scheduleIssue.blockedTimesOverlap,
          path: ["blockedTimes", index]
        });
      }
    });
  });

export const portfolioItemSchema = z.object({
  id: z.string().min(1),
  imageUrl: z.string().min(1),
  title: localizedTextSchema,
  order: z.number().int().min(0),
  active: z.boolean(),
  subject: z.enum(["client", "no_client"]).optional(),
  clientId: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  serviceId: z.string().trim().min(1).max(120).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

const wholeNumber = (min: number, max: number) => z.number().int().min(min).max(max);

/** Client groups and discounts (see ClientRules); the day thresholds must grow. */
export const clientRulesSchema = z
  .object({
    newClientDays: wholeNumber(1, 365),
    activeDays: wholeNumber(1, 1000),
    lostDays: wholeNumber(2, 3000),
    vipAuto: z.boolean(),
    vipMinVisits: wholeNumber(0, 1000),
    vipMinSpent: wholeNumber(0, 1_000_000_000),
    vipDiscountPercent: wholeNumber(0, 100),
    blacklistAuto: z.boolean(),
    blacklistNoShows: wholeNumber(0, 100),
    birthdayDiscountPercent: wholeNumber(0, 100),
    birthdayDiscountDays: wholeNumber(1, 90),
    retentionYears: wholeNumber(1, 50).default(5)
  })
  .superRefine((rules, context) => {
    if (rules.lostDays <= rules.activeDays) {
      context.addIssue({ code: "custom", message: "client_rules_invalid", path: ["lostDays"] });
    }
  });

// Only web links: a javascript: or data: URL would end up in an href on the site.
const optionalUrlSchema = z.union([
  z.literal(""),
  z.string().trim().url().regex(/^https?:\/\//i, "invalid_url")
]);

export const clinicProfileSchema = z.object({
  name: localizedTextSchema,
  doctorName: localizedTextSchema,
  specialization: localizedTextSchema,
  address: localizedTextSchema,
  facebookUrl: optionalUrlSchema.default("")
});

/** Texts the doctor may leave empty in a language (that part is then hidden). */
const optionalLocalizedTextSchema = (max: number) =>
  z.object({
    hy: z.string().trim().max(max),
    ru: z.string().trim().max(max),
    en: z.string().trim().max(max)
  });

export const aboutSectionSchema = z.object({
  title: optionalLocalizedTextSchema(120),
  body: optionalLocalizedTextSchema(2000),
  note: optionalLocalizedTextSchema(1000),
  stats: z.array(optionalLocalizedTextSchema(120)).max(12)
});

/** A photo / video / YouTube block of a blog post; only files uploaded here or a YouTube id. */
export const blogMediaSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string().trim().min(1).max(80),
    kind: z.literal("image"),
    src: z.string().regex(/^\/(media|uploads)\/portfolio\/[A-Za-z0-9][A-Za-z0-9_-]*\.(jpe?g|png|webp)$/i),
    caption: optionalLocalizedTextSchema(1000)
  }),
  z.object({
    id: z.string().trim().min(1).max(80),
    kind: z.literal("video"),
    src: z.string().regex(/^\/media\/blog\/[A-Za-z0-9][A-Za-z0-9_-]*\.(mp4|webm|mov)$/),
    caption: optionalLocalizedTextSchema(1000)
  }),
  z.object({
    id: z.string().trim().min(1).max(80),
    kind: z.literal("youtube"),
    src: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
    caption: optionalLocalizedTextSchema(1000)
  })
]);

/** A blog post from the admin. At least one language must have a title. */
export const blogPostInputSchema = z
  .object({
    title: optionalLocalizedTextSchema(200),
    body: optionalLocalizedTextSchema(20000),
    imageUrl: z
      .string()
      .trim()
      .regex(/^\/(media|uploads)\/portfolio\/[A-Za-z0-9][A-Za-z0-9_-]*\.(jpe?g|png|webp)$/i)
      .optional()
      .or(z.literal("")),
    media: z.array(blogMediaSchema).max(30).optional(),
    published: z.boolean(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  })
  .refine((post) => Boolean(post.title.hy || post.title.ru || post.title.en), {
    message: "title_required",
    path: ["title"]
  });

export const settingsSchema = z.object({
  address: z.string().optional(),
  clinic: clinicProfileSchema.optional(),
  phone: z.string().min(1),
  instagramUrl: optionalUrlSchema,
  googleCalendarId: z.string().optional(),
  googleBookingsCalendarId: z.string().trim().max(300).optional(),
  telegramChatId: z.string().optional(),
  googleCalendarEnabled: z.boolean(),
  bookingHorizonDays: z.number().int().min(7).max(120).default(60),
  minBookingLeadMinutes: z.number().int().min(0).max(1440).default(60),
  aboutDoctor: localizedTextSchema,
  aboutSection: aboutSectionSchema.optional(),
  clientRules: clientRulesSchema.optional()
});

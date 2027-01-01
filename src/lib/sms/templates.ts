import type { Language } from "@/data/translations";
import type { LocalizedText } from "@/types/domain";
import type { SmsTemplate, SmsTemplateVariables, SmsType } from "@/types/sms";

/** Seed timestamp for default rows so createDefaultAppData stays deterministic. */
const SEED_TIMESTAMP = "2024-01-01T00:00:00.000Z";

export const TEMPLATE_LANGUAGES: Language[] = ["hy", "ru", "en"];

/**
 * Every message the clinic sends, in Armenian, Russian and English. The
 * doctor edits them in /admin/sms; these are the starting texts (the
 * Armenian ones should be read by a native speaker before going live).
 * Variables use {{name}} syntax and are optional - missing values render empty.
 */
const defaultTemplateSeeds: Partial<Record<SmsType, { name: LocalizedText; body: LocalizedText }>> = {
  booking_pending: {
    name: { hy: "Հայտը ստացվել է", ru: "Заявка получена", en: "Request received" },
    body: {
      hy: "Ձեր հայտը ստացվել է և սպասում է բժշկի հաստատմանը։",
      ru: "Ваша заявка получена и ждёт подтверждения врача.",
      en: "Your request has been received and is waiting for the doctor's confirmation."
    }
  },
  booking_confirmation: {
    name: { hy: "Հաստատման SMS", ru: "Подтверждение записи", en: "Booking confirmed" },
    body: {
      // Dr. Edgar's own wording (Jan 2, 2027). /map opens the clinic in Google Maps (src/app/map).
      hy: "Հարգելի {{clientName}}! Ձեր այցը Dr. Edgar-ի մոտ ամրագրված է՝ {{date}}-ի, ժամը {{time}}-ին։ Ծառայություններ՝ {{services}}։ {{price}}\nՀասցեն՝ https://dredgar.am/map\nՀարգանքներով՝ Dr. Edgar",
      ru: "Здравствуйте, {{clientName}}! Ваш визит к Dr. Edgar назначен на {{date}} в {{time}}. Услуги: {{services}}. {{price}}\nАдрес: https://dredgar.am/map\nС уважением, Dr. Edgar",
      en: "Dear {{clientName}}! Your visit to Dr. Edgar is booked for {{date}} at {{time}}. Services: {{services}}. {{price}}\nAddress: https://dredgar.am/map\nBest regards, Dr. Edgar"
    }
  },
  booking_reminder: {
    name: { hy: "Հիշեցման SMS", ru: "Напоминание (придёте?)", en: "Reminder (will you come?)" },
    body: {
      // Dr. Edgar's own wording (Jan 2, 2027). SMS does not ask "will you come?" any more;
      // in Telegram the client can still answer with buttons.
      hy: "Բարև Ձեզ {{clientName}}! Սիրով հիշեցնում ենք Ձեզ, որ վաղը ժամը {{time}}-ին Դուք ունեք այցի ամրագրում Dr. Edgar-ի մոտ։\nՀասցեն՝ https://dredgar.am/map\nՍիրով՝ Dr. Edgar։",
      ru: "Здравствуйте, {{clientName}}! С радостью напоминаем, что завтра в {{time}} у вас запись к Dr. Edgar.\nАдрес: https://dredgar.am/map\nС любовью, Dr. Edgar.",
      en: "Hello {{clientName}}! A friendly reminder that tomorrow at {{time}} you have an appointment with Dr. Edgar.\nAddress: https://dredgar.am/map\nWith love, Dr. Edgar."
    }
  },
  attendance_confirmed: {
    name: { hy: "Պատասխան՝ «Կգամ»", ru: "Ответ на «Приду»", en: "Reply to \"I'll come\"" },
    body: {
      hy: "Շնորհակալություն։ Սպասում ենք Ձեզ {{date}}, ժամը {{time}}-ին։",
      ru: "Спасибо! Ждём вас {{date}} в {{time}}.",
      en: "Thank you! See you on {{date}} at {{time}}."
    }
  },
  attendance_ask_reason: {
    name: { hy: "Պատասխան՝ «Չեմ գա»", ru: "Ответ на «Не приду»", en: "Reply to \"I can't come\"" },
    body: {
      hy: "Ձեր գրանցումը {{date}}, ժամը {{time}}-ին չեղարկվեց։ Նոր ժամի կարող եք գրանցվել ցանկացած պահի։",
      ru: "Ваша запись на {{date}} в {{time}} отменена. Записаться на другое время можно в любой момент.",
      en: "Your booking on {{date}} at {{time}} has been cancelled. You can book another time at any moment."
    }
  },
  telegram_start_help: {
    name: { hy: "Telegram՝ առանց հղման", ru: "Telegram: открыли бота без ссылки", en: "Telegram: bot opened without the link" },
    body: {
      hy: "Բարև Ձեզ։ Ծանուցումները միացնելու համար բացեք այն հղումը, որը ստացել եք կայքում գրանցվելուց հետո։",
      ru: "Здравствуйте! Чтобы подключить уведомления, откройте ссылку, которую вы получили после записи на сайте.",
      en: "Hello! To connect notifications, open the link you got after booking on the website."
    }
  },
  telegram_linked: {
    name: { hy: "Telegram-ը միացված է", ru: "Telegram подключён", en: "Telegram connected" },
    body: {
      hy: "Բարև Ձեզ, {{clientName}}։ Այժմ գրանցման հիշեցումները կստանաք այստեղ՝ Telegram-ում։",
      ru: "Здравствуйте, {{clientName}}! Теперь напоминания о записи будут приходить сюда, в Telegram.",
      en: "Hello {{clientName}}! From now on, booking reminders will arrive here in Telegram."
    }
  },
  booking_cancelled: {
    name: { hy: "Չեղարկման SMS", ru: "Запись отменена", en: "Booking cancelled" },
    body: {
      // Dr. Edgar's own wording (Jan 2, 2027).
      hy: "Բարև Ձեզ։ Հարգելի {{clientName}}։ Ձեր այցը Dr. Edgar-ի մոտ՝ {{date}} օրվա համար չեղարկվել է։ Խնդրում ենք կապ հաստատել մեզ հետ՝ նոր հարմար ժամ ընտրելու համար։",
      ru: "Здравствуйте, {{clientName}}! Ваш визит к Dr. Edgar на {{date}} отменён. Пожалуйста, свяжитесь с нами, чтобы выбрать новое удобное время.",
      en: "Hello, dear {{clientName}}! Your visit to Dr. Edgar on {{date}} has been cancelled. Please contact us to choose a new convenient time."
    }
  },
  booking_rescheduled: {
    name: { hy: "Ժամի փոփոխման SMS", ru: "Запись перенесена", en: "Booking moved" },
    body: {
      hy: "Ձեր գրանցումը {{clinicName}}-ի մոտ տեղափոխվել է {{date}}, ժամը {{time}}։ {{customMessage}}",
      ru: "Ваша запись в {{clinicName}} перенесена на {{date}}, {{time}}. {{customMessage}}",
      en: "Your booking at {{clinicName}} has been moved to {{date}} at {{time}}. {{customMessage}}"
    }
  },
  booking_reschedule_offer: {
    name: { hy: "Այլ ժամի առաջարկ", ru: "Предложение другого времени", en: "Other times offered" },
    body: {
      hy: "Ձեր նախընտրած ժամը հասանելի չէ կամ փոփոխվել է։\nԿարող ենք առաջարկել հետևյալ ժամերը՝\n{{options}}\nԽնդրում ենք կապ հաստատել մեզ հետ՝ հարմար տարբերակը հաստատելու համար։",
      ru: "Выбранное время недоступно или изменилось.\nМожем предложить:\n{{options}}\nСвяжитесь с нами, чтобы подтвердить удобный вариант.",
      en: "The time you chose is not available or has changed.\nWe can offer:\n{{options}}\nPlease contact us to confirm the option that suits you."
    }
  },
  birthday: {
    name: { hy: "Ծննդյան SMS", ru: "Поздравление с днём рождения", en: "Birthday greeting" },
    body: {
      hy: "Շնորհավորում ենք Ձեր ծննդյան օրվա կապակցությամբ, {{clientName}}։ {{clinicName}}-ը Ձեզ նվիրում է {{discount}} զեղչ, որը գործում է մինչև {{validUntil}}։",
      ru: "{{clientName}}, поздравляем вас с днём рождения! {{clinicName}} дарит вам скидку {{discount}} — она действует до {{validUntil}}.",
      en: "Happy birthday, {{clientName}}! {{clinicName}} gives you a {{discount}} discount, valid until {{validUntil}}."
    }
  },
  loyalty: {
    name: { hy: "Լոյալության / առաջարկի SMS", ru: "Акция для постоянных клиентов", en: "Offer for regular clients" },
    body: {
      hy: "Հարգելի {{clientName}}, {{clinicName}} կլինիկան ունի հատուկ առաջարկ մշտական հաճախորդների համար։ {{customMessage}}",
      ru: "Уважаемый(ая) {{clientName}}, у {{clinicName}} есть специальное предложение для постоянных клиентов. {{customMessage}}",
      en: "Dear {{clientName}}, {{clinicName}} has a special offer for regular clients. {{customMessage}}"
    }
  },
  marketing_stopped: {
    name: { hy: "Հրաժարում ակցիաներից", ru: "Отписка от акций", en: "Unsubscribed from offers" },
    body: {
      hy: "Դուք այլևս չեք ստանա ակցիաներ և շնորհավորանքներ։ Գրանցման հիշեցումները կշարունակեն գալ։",
      ru: "Вы больше не будете получать акции и поздравления. Напоминания о записях будут приходить как раньше.",
      en: "You will no longer receive offers and greetings. Booking reminders will still be sent."
    }
  },
  booking_schedule_change: {
    name: { hy: "Գրանցումը չեղարկվել է (փոխված ժամեր)", ru: "Запись отменена (изменились часы)", en: "Booking cancelled (hours changed)" },
    body: {
      hy: "{{clientName}}, {{date}} {{time}}-ի Ձեր գրանցումը չեղարկվել է՝ փոխվել են ժամերը։ Նոր ժամ՝ {{bookingLink}}, հեռ․՝ {{clinicPhone}}",
      ru: "{{clientName}}, ваша запись {{date}} в {{time}} отменена: изменились часы работы. Новое время: {{bookingLink}}, тел. {{clinicPhone}}",
      en: "Dear {{clientName}}, unfortunately your booking on {{date}} at {{time}} was cancelled because the working hours changed. Choose a new time: {{bookingLink}} or call {{clinicPhone}}."
    }
  },
  sms_auto_reply: {
    name: { hy: "Ավտոպատասխան SMS-ին (գրանցման հղում)", ru: "Автоответ на SMS (ссылка для записи)", en: "SMS auto-reply (booking link)" },
    body: {
      hy: "Կարող եք գրանցվել այս հղումով՝ {{bookingLink}}",
      ru: "Записаться можно по ссылке: {{bookingLink}}",
      en: "You can book using this link: {{bookingLink}}"
    }
  }
};

/**
 * A starting text the doctor asked to change on the live site: stored
 * templates of that type with a lower revision get the new text once (the
 * revision is kept, so the doctor's later edits stay).
 */
const TEMPLATE_REVISIONS: Partial<Record<SmsType, number>> = {
  booking_confirmation: 5,
  booking_reminder: 3,
  // Jan 2, 2027: no longer asks the client to write the reason.
  attendance_ask_reason: 2,
  booking_cancelled: 2
};

/** Message types that are no longer sent; stored texts of them are dropped. */
const REMOVED_TEMPLATE_TYPES: SmsType[] = ["attendance_reply_hint", "attendance_reason_thanks"];

/** Types that have an editable template in the admin, in display order. */
export const TEMPLATE_TYPES = Object.keys(defaultTemplateSeeds) as SmsType[];

/** Armenian keeps the historical ids (tmpl_<type>), so edited texts survive. */
export const templateId = (type: SmsType, language: Language) =>
  language === "hy" ? `tmpl_${type}` : `tmpl_${type}_${language}`;

export const createDefaultSmsTemplates = (): SmsTemplate[] =>
  TEMPLATE_TYPES.flatMap((type) =>
    TEMPLATE_LANGUAGES.map((language) => ({
      id: templateId(type, language),
      type,
      name: defaultTemplateSeeds[type]!.name[language],
      language,
      body: defaultTemplateSeeds[type]!.body[language],
      enabled: true,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      ...(TEMPLATE_REVISIONS[type] ? { revision: TEMPLATE_REVISIONS[type] } : {})
    }))
  );

/**
 * Stored templates plus the default ones that are missing (a new message type
 * or language), so an update adds texts without touching edited ones.
 */
export const withMissingDefaultTemplates = (stored: SmsTemplate[]): SmsTemplate[] => {
  const present = new Set(stored.map((template) => `${template.type}:${template.language}`));
  // SMS no longer asks "will you come?" (Jan 2, 2027): the "reply 1 / 2"
  // template is gone and {{replyHint}} is taken out of stored texts.
  // Jan 2, 2027: the "thanks for the reason" message is gone too (the reason is not asked).
  const upgraded = stored.filter((template) => !REMOVED_TEMPLATE_TYPES.includes(template.type)).map((row) => {
    const template = /\{\{\s*replyHint\s*\}\}/.test(row.body)
      ? { ...row, body: row.body.replace(/\s*\{\{\s*replyHint\s*\}\}/g, "").trim() }
      : row;
    const revision = TEMPLATE_REVISIONS[template.type];
    const seed = defaultTemplateSeeds[template.type];
    if (!revision || !seed || (template.revision ?? 1) >= revision) return template;
    return { ...template, body: seed.body[template.language] ?? template.body, revision };
  });
  return [
    ...upgraded,
    ...createDefaultSmsTemplates().filter(
      (template) => !present.has(`${template.type}:${template.language}`)
    )
  ];
};

/**
 * The template for a message type in the client's language: an enabled one
 * in that language, else an enabled Armenian one, else any of that type.
 */
export function pickTemplate(
  templates: SmsTemplate[],
  type: SmsType,
  language: Language = "hy"
): SmsTemplate | undefined {
  const ofType = templates.filter((template) => template.type === type);
  return (
    ofType.find((template) => template.language === language && template.enabled) ??
    ofType.find((template) => template.language === "hy" && template.enabled) ??
    ofType.find((template) => template.language === language) ??
    ofType[0]
  );
}

const variablePattern = /\{\{\s*([a-zA-Z]+)\s*\}\}/g;

/**
 * Replace {{variables}} in a template body. Unknown or missing variables are
 * replaced with an empty string, and any resulting double spaces are collapsed
 * so the message reads cleanly even when optional fields are absent.
 */
export const renderTemplateBody = (
  body: string,
  variables: Partial<SmsTemplateVariables>
): string =>
  body
    .replace(variablePattern, (_match, name: string) => {
      const value = variables[name as keyof SmsTemplateVariables];
      return value === undefined || value === null ? "" : String(value);
    })
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .trim();

/** Variables a template may use, shown in the admin editor. */
export const AVAILABLE_TEMPLATE_VARIABLES: Array<keyof SmsTemplateVariables> = [
  "clientName",
  "phone",
  "date",
  "time",
  "services",
  "price",
  "doctorName",
  "clinicName",
  "clinicPhone",
  "clinicAddress",
  "mapsLink",
  "bookingLink",
  "discount",
  "validUntil",
  "options",
  "customMessage"
];

/** "Արժեքը՝ 60 000 դրամ։" for {{price}}; "" when the price is 0 or unknown, so nobody gets "0 AMD". */
export const formatMessagePrice = (amount: number, language: Language) => {
  if (!Number.isFinite(amount) || amount <= 0) {
    return "";
  }
  const grouped = (separator: string) => String(Math.round(amount)).replace(/\B(?=(\d{3})+$)/g, separator);
  return language === "hy"
    ? `Արժեքը՝ ${grouped(" ")} դրամ։`
    : language === "ru"
      ? `Стоимость: ${grouped(" ")} драм.`
      : `Price: ${grouped(",")} AMD.`;
};

/** Dates in messages: 20.10.2026 reads the same in all three languages. */
export const formatMessageDate = (date: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : date;
};

/**
 * The text of a message for one client and channel, from the stored template
 * in the client's language.
 */
export function renderMessage(
  templates: SmsTemplate[],
  params: {
    type: SmsType;
    language?: Language;
    variables: Partial<SmsTemplateVariables>;
    channel?: string;
    interactive?: "attendance";
  }
): string {
  const language = params.language ?? "hy";
  const bodyOf = (type: SmsType) =>
    pickTemplate(templates, type, language)?.body ??
    defaultTemplateSeeds[type]?.body[language] ??
    "";
  const body = bodyOf(params.type);

  if (!body) {
    return (params.variables.customMessage ?? "").trim();
  }
  // No "reply 1 / 2" line any more: SMS does not ask "will you come?"
  // (Telegram has its own buttons). A leftover {{replyHint}} renders empty.
  return renderTemplateBody(body, { ...params.variables, replyHint: "" });
}

/** GSM-7 basic alphabet: such SMS fit 160 characters (153 per part). */
const gsmCharacters =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const gsmExtended = "^{}\[~]|€";

/**
 * How many SMS parts a text takes: Latin text 160 characters (153 per part
 * when longer), Armenian or Russian (Unicode) 70 (67 per part). Each part is
 * paid separately.
 */
export function smsParts(text: string): { characters: number; parts: number; unicode: boolean } {
  const chars = [...text];
  const unicode = chars.some((char) => !gsmCharacters.includes(char) && !gsmExtended.includes(char));
  const length = unicode ? chars.length : chars.reduce((sum, char) => sum + (gsmExtended.includes(char) ? 2 : 1), 0);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  return {
    characters: length,
    parts: length === 0 ? 0 : length <= single ? 1 : Math.ceil(length / multi),
    unicode
  };
}

/** The default text of a template (for "restore the original text"). */
export const defaultTemplateBody = (type: SmsType, language: Language) =>
  defaultTemplateSeeds[type]?.body[language];

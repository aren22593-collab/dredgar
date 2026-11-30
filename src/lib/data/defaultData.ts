import { defaultServices } from "@/data/services";
import { createDefaultSmsTemplates } from "@/lib/sms/templates";
import type {
  ClinicProfile,
  AppData,
  BlockedTime,
  PortfolioItem,
  Settings,
  WorkingHours
} from "@/types/domain";

export const defaultWorkingHours: WorkingHours[] = [
  { dayOfWeek: 0, enabled: false, startTime: "10:00", endTime: "18:00", breaks: [] },
  {
    dayOfWeek: 1,
    enabled: true,
    startTime: "10:00",
    endTime: "19:00",
    breaks: [{ startTime: "13:00", endTime: "14:00" }]
  },
  {
    dayOfWeek: 2,
    enabled: true,
    startTime: "10:00",
    endTime: "19:00",
    breaks: [{ startTime: "13:00", endTime: "14:00" }]
  },
  {
    dayOfWeek: 3,
    enabled: true,
    startTime: "10:00",
    endTime: "19:00",
    breaks: [{ startTime: "13:00", endTime: "14:00" }]
  },
  {
    dayOfWeek: 4,
    enabled: true,
    startTime: "10:00",
    endTime: "19:00",
    breaks: [{ startTime: "13:00", endTime: "14:00" }]
  },
  {
    dayOfWeek: 5,
    enabled: true,
    startTime: "10:00",
    endTime: "18:00",
    breaks: [{ startTime: "13:00", endTime: "14:00" }]
  },
  { dayOfWeek: 6, enabled: true, startTime: "11:00", endTime: "16:00", breaks: [] }
];

export const defaultBlockedTimes: BlockedTime[] = [];

const portfolioTitles: Array<PortfolioItem["title"]> = [
  {
    hy: "Շուրթերի կորեկցիա",
    ru: "Коррекция губ",
    en: "Lip correction"
  },
  {
    hy: "Դեմքի լիֆտինգ",
    ru: "Лифтинг лица",
    en: "Face lifting"
  },
  {
    hy: "Մաշկի խնամք",
    ru: "Уход за кожей",
    en: "Skin care"
  },
  {
    hy: "Բոտուլինոթերապիա",
    ru: "Ботулинотерапия",
    en: "Botulinum therapy"
  },
  {
    hy: "Բիոռևիտալիզացիա",
    ru: "Биоревитализация",
    en: "Biorevitalization"
  },
  {
    hy: "UltraFormer",
    ru: "UltraFormer",
    en: "UltraFormer"
  },
  {
    hy: "Ֆիլերային մոդելավորում",
    ru: "Филлерное моделирование",
    en: "Filler modeling"
  },
  {
    hy: "Մեզոթերապիա",
    ru: "Мезотерапия",
    en: "Mesotherapy"
  },
  {
    hy: "Կոլագենոթերապիա",
    ru: "Коллагенотерапия",
    en: "Collagen therapy"
  }
];

/**
 * Procedure category of each starting portfolio item, for the filters on the
 * Works page only (the admin keeps them uncategorized until the doctor edits them).
 */
export const DEFAULT_PORTFOLIO_CATEGORIES: Record<string, string | undefined> = {
  "work-1": "lips",
  "work-2": "ultraformer",
  "work-3": "skincare",
  "work-4": "botox",
  "work-5": "biorevitalization",
  "work-6": "ultraformer",
  "work-7": "fillers",
  "work-8": "mesotherapy",
  "work-9": "collagen"
};

export const defaultPortfolio: PortfolioItem[] = portfolioTitles.map((title, index) => ({
  id: `work-${index + 1}`,
  imageUrl: "/images/doctor.jpg",
  title,
  order: index + 1,
  active: true
}));

/**
 * Starting clinic details for a new install. They are edited in Settings;
 * the site, messages, bots and privacy policy read them from the settings.
 */
export const defaultClinicProfile: ClinicProfile = {
  name: { hy: "Dr. Edgar", ru: "Dr. Edgar", en: "Dr. Edgar" },
  doctorName: { hy: "Dr. Edgar", ru: "Dr. Edgar", en: "Dr. Edgar" },
  specialization: { hy: "բժիշկ-կոսմետոլոգ", ru: "врач-косметолог", en: "cosmetologist doctor" },
  address: {
    hy: "Երևան, Սայաթ-Նովա 33",
    ru: "Ереван, Саят-Нова 33",
    en: "Yerevan, Sayat-Nova 33"
  },
  facebookUrl: ""
};

export const defaultSettings: Settings = {
  phone: "+37400000000",
  instagramUrl: "https://www.instagram.com/dr.edgar__/",
  clinic: defaultClinicProfile,
  googleCalendarId: "",
  telegramChatId: "",
  googleCalendarEnabled: false,
  bookingHorizonDays: 60,
  minBookingLeadMinutes: 60,
  smsAutoSendEnabled: false,
  smsReminderEnabled: true,
  smsReminderOffsets: [1],
  smsBirthdayAutoSendEnabled: true,
  reminderTime: "18:00",
  quietHoursStart: "21:00",
  quietHoursEnd: "09:00",
  aboutDoctor: {
    hy:
      "Բժիշկը համադրում է բժշկական փորձը, ժամանակակից կոսմետոլոգիական տեխնոլոգիաները և անհատական խորհրդատվությունը՝ յուրաքանչյուր այցը դարձնելով վստահելի, հանգիստ և պրեմիում փորձառություն։",
    ru:
      "Врач сочетает медицинский опыт, современные косметологические технологии и персональную консультацию, чтобы каждый визит был спокойным, доверительным и премиальным.",
    en:
      "The doctor combines medical experience, modern aesthetic technologies, and individual consultation to make every visit calm, trusted, and premium."
  }
};

export const createDefaultAppData = (): AppData => ({
  services: defaultServices,
  bookings: [],
  clients: [],
  clientProcedureRecords: [],
  clientNotes: [],
  clientPhotos: [],
  workingHours: defaultWorkingHours,
  blockedTimes: defaultBlockedTimes,
  dayOverrides: [],
  calendarNotes: [],
  googleEvents: [],
  portfolio: defaultPortfolio,
  settings: defaultSettings,
  smsTemplates: createDefaultSmsTemplates(),
  smsQueue: [],
  smsLogs: [],
  schedulerState: {}
});

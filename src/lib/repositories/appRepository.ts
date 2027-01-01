import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createDefaultAppData, DEFAULT_PORTFOLIO_CATEGORIES } from "@/lib/data/defaultData";
import { withMissingDefaultTemplates } from "@/lib/sms/templates";
import { migrateChannel } from "@/lib/messaging/channels";
import { clinicToday, toUtcIso } from "@/lib/time/clinicTime";
import { resolveClinicProfile } from "@/lib/settings/clinicProfile";
import { resolveAboutSection } from "@/lib/settings/aboutSection";
import { resolveServiceCategories } from "@/lib/services/serviceCategories";
import { migrateConsentJournal } from "@/lib/clients/consents";
import { resolveClientRules } from "@/lib/clients/clientSegments";
import { publicPortfolio } from "@/lib/portfolio/portfolioConsent";
import { createDailyBackup, getBackupDirectory } from "@/lib/storage/backups";
import {
  StorageCorruptedError,
  corruptedStorageHelp,
  fileSignature,
  parseDataFile,
  withFileLock,
  writeFileAtomic
} from "@/lib/storage/dataFile";
import type {
  ServiceCategory,
  AppData,
  BlockedTime,
  Booking,
  BookingStatus,
  PortfolioItem,
  Service,
  Settings,
  WorkingHours
} from "@/types/domain";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";
import { clientBotConfig } from "@/lib/telegram/clientBot";

// Resolved on every use (not at import), so STORAGE_DIR always applies.
const dataDirectory = () => getStorageDirectory();
const dataPath = () => path.join(dataDirectory(), "app-data.json");

export const SERVICE_IN_USE = "Service is used by upcoming bookings";
export const CATEGORY_IN_USE = "Category still has treatments";
const activeBookingStatuses: BookingStatus[] = [
  "pending",
  "confirmed",
  "reschedule_requested"
];

/**
 * The in-memory copy of the data and the queue that serializes writes. They
 * live on globalThis, per data file: Next.js may load this module more than
 * once in one server (the scheduler from instrumentation, the API routes),
 * and two caches or two write queues could overwrite each other's changes.
 * The hosting may also run several server processes, each with its own copy:
 * so the copy is used only while the file on disk is still the same one, and
 * every change is made under a lock on the freshest file (updateData).
 */
type DataStore = {
  cache: AppData | null;
  /** The file the cache was read from or written to (fileSignature). */
  signature: string;
  queue: Promise<unknown>;
};
type DataStoreGlobal = typeof globalThis & { __edgarDataStores?: Map<string, DataStore> };

const store = (): DataStore => {
  const holder = globalThis as DataStoreGlobal;
  holder.__edgarDataStores ??= new Map();
  const key = dataPath();
  let state = holder.__edgarDataStores.get(key);
  if (!state) {
    state = { cache: null, signature: "", queue: Promise.resolve() };
    holder.__edgarDataStores.set(key, state);
  }
  return state;
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const containsMojibake = (value: unknown): boolean => {
  if (typeof value === "string") {
    return /[ÐÑÕÖÂ]/.test(value);
  }

  if (Array.isArray(value)) {
    return value.some(containsMojibake);
  }

  if (value && typeof value === "object") {
    return Object.values(value).some(containsMojibake);
  }

  return false;
};

const isCurrentChannel = (value: unknown) => migrateChannel(value) === value;

const mergeWithDefaults = (data: Partial<AppData>): AppData => {
  const defaults = createDefaultAppData();
  const useDefaultServices = !data.services?.length || containsMojibake(data.services);
  const useDefaultPortfolio = !data.portfolio?.length || containsMojibake(data.portfolio);
  const settings = containsMojibake(data.settings)
    ? defaults.settings
    : {
        ...defaults.settings,
        ...(data.settings ?? {}),
        // Files from before the clinic profile: the old one-language address
        // becomes the address in all three languages until the doctor edits it.
        clinic: data.settings?.clinic ?? resolveClinicProfile({ address: data.settings?.address })
      };

  return {
    services: useDefaultServices ? defaults.services : data.services!,
    // Channels: records created before channels existed get "sms", and the
    // removed Viber channel becomes "sms" too (idempotent, persisted on the
    // next write).
    bookings: (data.bookings ?? defaults.bookings).map((booking) =>
      booking.preferredChannel === undefined || isCurrentChannel(booking.preferredChannel)
        ? booking
        : { ...booking, preferredChannel: migrateChannel(booking.preferredChannel) }
    ),
    // Consents given before the journal existed become its first records.
    clients: (data.clients ?? defaults.clients).map((client) =>
      migrateConsentJournal(
        isCurrentChannel(client.preferredChannel)
          ? client
          : { ...client, preferredChannel: migrateChannel(client.preferredChannel) }
      )
    ),
    clientProcedureRecords:
      data.clientProcedureRecords ?? defaults.clientProcedureRecords,
    clientNotes: data.clientNotes ?? defaults.clientNotes,
    clientPhotos: data.clientPhotos ?? defaults.clientPhotos,
    workingHours: data.workingHours?.length
      ? data.workingHours
      : defaults.workingHours,
    blockedTimes: data.blockedTimes ?? defaults.blockedTimes,
    dayOverrides: data.dayOverrides ?? defaults.dayOverrides,
    calendarNotes: data.calendarNotes ?? defaults.calendarNotes,
    googleEvents: data.googleEvents ?? defaults.googleEvents,
    portfolio: useDefaultPortfolio ? defaults.portfolio : data.portfolio!,
    // The doctor's blog (listed here, otherwise it would be dropped on every write).
    blogPosts: data.blogPosts ?? [],
    settings,
    // SMS collections must be listed explicitly here, otherwise they would be
    // dropped on every write. Default templates are added for every message
    // type and language that is missing; edited ones are kept.
    smsTemplates: withMissingDefaultTemplates(data.smsTemplates ?? []),
    // scheduledAt is compared as a string with "now" in UTC ISO, so every
    // value must be UTC ISO; older zone-less reminder times are migrated here
    // (idempotent, persisted on the next write).
    smsQueue: (data.smsQueue ?? defaults.smsQueue).map((item) => ({
      ...item,
      scheduledAt: toUtcIso(item.scheduledAt),
      channel: migrateChannel(item.channel)
    })),
    schedulerState: data.schedulerState ?? defaults.schedulerState,
    smsLogs: (data.smsLogs ?? defaults.smsLogs).map((log) =>
      isCurrentChannel(log.channel) ? log : { ...log, channel: migrateChannel(log.channel) }
    )
  };
};

async function readData(): Promise<AppData> {
  const { cache: cached, signature: cachedSignature } = store();
  // Taken before reading: if the file changes meanwhile, the next read sees it.
  const signature = await fileSignature(dataPath());
  if (cached && signature && signature === cachedSignature) {
    return clone(cached);
  }

  let raw: string;
  try {
    raw = await readFile(dataPath(), "utf-8");
  } catch (error) {
    // Only a missing file means "first start": create the defaults. Any
    // other read error (permissions, disk) must not lead to an overwrite.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    const defaults = createDefaultAppData();
    await writeData(defaults);
    return clone(defaults);
  }

  try {
    const data = mergeWithDefaults(parseDataFile<Partial<AppData>>(raw, dataPath()));
    store().cache = data;
    store().signature = signature;
    return clone(data);
  } catch (error) {
    // A damaged file is never replaced with empty defaults (that used to
    // wipe every client): stop with a clear error until it is restored.
    if (error instanceof StorageCorruptedError) {
      console.error(corruptedStorageHelp(dataPath(), getBackupDirectory(dataDirectory())), {
        reason: error.reason
      });
    }
    throw error;
  }
}

async function writeData(data: AppData) {
  const next = clone(data);
  await mkdir(dataDirectory(), { recursive: true });
  await writeFileAtomic(dataPath(), JSON.stringify(next, null, 2));
  const signature = await fileSignature(dataPath());
  // The cache follows the disk: a failed write leaves the old data in place.
  store().cache = next;
  store().signature = signature;
  return next;
}

/**
 * Today's copy of the data file in the backup folder (once per clinic day,
 * the newest 30 are kept). Waits for pending writes so the copy is whole.
 */
async function backupDaily(date = clinicToday()) {
  await store().queue;
  return createDailyBackup({
    dataPath: dataPath(),
    backupDirectory: getBackupDirectory(dataDirectory()),
    date
  });
}

async function updateData(updater: (data: AppData) => AppData | Promise<AppData>) {
  const runUpdate = () =>
    withFileLock(dataPath(), async () => {
      const current = await readData();
      const next = await updater(current);
      return clone(await writeData(mergeWithDefaults(next)));
    });
  const state = store();
  const result = state.queue.then(runUpdate, runUpdate);
  state.queue = result.catch(() => undefined);
  return result;
}

export const appRepository = {
  getData: readData,
  updateData,
  backupDaily,

  async getPublicSiteData() {
    const data = await readData();

    return {
      services: data.services.filter((service) => service.active),
      workingHours: data.workingHours,
      // Day off / other hours on a date, again without the private reason.
      dayOverrides: data.dayOverrides.map(({ date, enabled, startTime, endTime, breaks }) => ({
        date,
        enabled,
        startTime,
        endTime,
        breaks
      })),
      // Only when the doctor is away, never why: `reason` is private.
      blockedTimes: data.blockedTimes.map(({ id, date, startTime, endTime }) => ({
        id,
        date,
        startTime,
        endTime
      })),
      // A client's photo disappears from the site as soon as the consent is withdrawn.
      portfolio: publicPortfolio(data.portfolio, data.clients)
        // The category is for the filters on the Works page (starting items get theirs by id).
        .map(({ id, imageUrl, title, order, active, category }) => ({
          id,
          imageUrl,
          title,
          order,
          active,
          category: category || DEFAULT_PORTFOLIO_CATEGORIES[id]
        }))
        .sort((a, b) => a.order - b.order),
      settings: {
        clinic: resolveClinicProfile(data.settings),
        retentionYears: resolveClientRules(data.settings).retentionYears,
        phone: data.settings.phone,
        instagramUrl: data.settings.instagramUrl,
        bookingHorizonDays: data.settings.bookingHorizonDays,
        aboutDoctor: data.settings.aboutDoctor,
        aboutSection: resolveAboutSection(data.settings),
        serviceCategories: resolveServiceCategories(data.settings.serviceCategories)
      },
      today: clinicToday(),
      telegramAvailable: Boolean(clientBotConfig().username)
    };
  },

  async listServices(includeInactive = true) {
    const data = await readData();
    return includeInactive
      ? data.services
      : data.services.filter((service) => service.active);
  },

  async upsertService(service: Service) {
    return updateData((data) => ({
      ...data,
      services: data.services.some((item) => item.id === service.id)
        ? data.services.map((item) => (item.id === service.id ? service : item))
        : [...data.services, service]
    }));
  },

  /**
   * Saves the doctor's category list. `moves` (removed id → kept id) first
   * moves a removed category's treatments and works to another category;
   * a removed category that still has treatments is refused.
   */
  async saveServiceCategories(categories: ServiceCategory[], moves: Record<string, string> = {}) {
    return updateData((data) => {
      const kept = new Set(categories.map((category) => category.id));
      const moved = (id: string | undefined) => (id && !kept.has(id) && moves[id] && kept.has(moves[id]) ? moves[id] : id);
      const services = data.services.map((service) => ({ ...service, category: moved(service.category)! }));
      if (services.some((service) => !kept.has(service.category))) {
        throw new Error(CATEGORY_IN_USE);
      }
      return {
        ...data,
        services,
        // A work left in a removed, empty category simply loses its category.
        portfolio: data.portfolio.map((item) => {
          if (!item.category) return item;
          const category = moved(item.category);
          return { ...item, category: category && kept.has(category) ? category : undefined };
        }),
        settings: { ...data.settings, serviceCategories: categories }
      };
    });
  },

  /**
   * Refuses while the service is part of an upcoming active booking (the
   * doctor should cancel/move those first, or just deactivate the service).
   * Checked inside the write so a booking made meanwhile is not missed.
   */
  async deleteService(serviceId: string) {
    return updateData((data) => {
      const today = clinicToday();
      const inUse = data.bookings.some(
        (booking) =>
          booking.date >= today &&
          activeBookingStatuses.includes(booking.status) &&
          booking.selectedServiceIds.includes(serviceId)
      );

      if (inUse) {
        throw new Error(SERVICE_IN_USE);
      }

      return {
        ...data,
        services: data.services.filter((service) => service.id !== serviceId)
      };
    });
  },

  async listBookings() {
    const data = await readData();
    return data.bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getBooking(bookingId: string) {
    const data = await readData();
    return data.bookings.find((booking) => booking.id === bookingId) ?? null;
  },

  async saveBooking(booking: Booking) {
    return updateData((data) => ({
      ...data,
      bookings: data.bookings.some((item) => item.id === booking.id)
        ? data.bookings.map((item) => (item.id === booking.id ? booking : item))
        : [booking, ...data.bookings]
    }));
  },

  async updateBooking(bookingId: string, patch: Partial<Booking>) {
    let updatedBooking: Booking | null = null;
    await updateData((data) => ({
      ...data,
      bookings: data.bookings.map((booking) => {
        if (booking.id !== bookingId) {
          return booking;
        }

        updatedBooking = {
          ...booking,
          ...patch,
          updatedAt: new Date().toISOString()
        };
        return updatedBooking;
      })
    }));

    return updatedBooking;
  },

  async updateSchedule(workingHours: WorkingHours[], blockedTimes: BlockedTime[]) {
    return updateData((data) => ({
      ...data,
      workingHours,
      blockedTimes
    }));
  },

  async updatePortfolio(portfolio: PortfolioItem[]) {
    return updateData((data) => ({
      ...data,
      portfolio
    }));
  },

  async updateSettings(settings: Partial<Settings>) {
    return updateData((data) => ({
      ...data,
      settings: { ...data.settings, ...settings }
    }));
  }
};

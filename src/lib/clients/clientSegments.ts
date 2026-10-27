import { addDays } from "@/lib/availability/time";
import type {
  Booking,
  BookingStatus,
  Client,
  ClientFlagMode,
  ClientRules,
  Settings
} from "@/types/domain";

/**
 * CRM segments, VIP / blacklist and the discount, computed from a client and
 * their bookings with the rules from the settings. Pure functions: "today"
 * (clinic date, YYYY-MM-DD) is passed in, so the same numbers come out on the
 * server, in the browser and in tests. Every page uses these - the client
 * list, the client card, the dashboard, mailings and booking forms.
 *
 * Activity segments are mutually exclusive - every client is in exactly one of
 * new / active / sleeping / lost - so their percentages add up to 100.
 * VIP, blacklist and the other groups are extra filters on top.
 */

export const DEFAULT_CLIENT_RULES: ClientRules = {
  newClientDays: 30,
  activeDays: 90,
  lostDays: 180,
  vipAuto: true,
  vipMinVisits: 10,
  vipMinSpent: 0,
  vipDiscountPercent: 15,
  blacklistAuto: true,
  blacklistNoShows: 3,
  birthdayDiscountPercent: 10,
  birthdayDiscountDays: 14,
  retentionYears: 5
};

/** The rules in the settings, with defaults for anything not set. */
export const resolveClientRules = (settings?: Pick<Settings, "clientRules">): ClientRules => ({
  ...DEFAULT_CLIENT_RULES,
  ...(settings?.clientRules ?? {})
});

export type ActivitySegment = "new" | "active" | "sleeping" | "lost";

/** Where a mark or a discount comes from: the doctor, or a rule. */
export type FlagSource = "manual" | "rule";
export type DiscountSource = "manual" | "vip" | "birthday";

const upcomingStatuses = new Set<BookingStatus>(["pending", "confirmed", "reschedule_requested"]);

export type ClientStats = {
  /** Completed visits: the stored counter (it includes imported history) or the completed bookings, whichever is larger. */
  visits: number;
  /** Sum of completed bookings, AMD. */
  totalSpent: number;
  /** Visits marked "did not come". */
  noShows: number;
  lastVisitDate?: string;
  hasUpcoming: boolean;
  nextBookingDate?: string;
  segment: ActivitySegment;
  isVip: boolean;
  vipSource?: FlagSource;
  isBlacklisted: boolean;
  blacklistSource?: FlagSource;
  /** The discount the doctor should give now (the largest one), or null. */
  discount: { percent: number; source: DiscountSource } | null;
  /**
   * No visit (or, without visits, no booking and no new card) for longer than
   * rules.retentionYears and nothing booked: the data should be reviewed and
   * deleted if it is no longer needed. Nothing is deleted automatically.
   */
  retentionDue: boolean;
};

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `from` is later. */
export const daysBetweenDates = (from: string, to: string) => {
  const toUtc = (value: string) => {
    const [year, month, day] = value.slice(0, 10).split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
};

const maxDate = (...values: Array<string | undefined>) =>
  values.filter((value): value is string => Boolean(value)).sort().at(-1);

/** Clinic date of an ISO timestamp is close enough here; only the day matters. */
const dateOf = (value: string) => value.slice(0, 10);

/** The doctor's VIP choice; older records only had the isVip flag / "vip" status. */
export const vipModeOf = (client: Pick<Client, "vipMode" | "isVip" | "status">): ClientFlagMode =>
  client.vipMode ?? (client.isVip || client.status === "vip" ? "on" : "auto");

export const blacklistModeOf = (
  client: Pick<Client, "blacklistMode" | "isBlacklisted" | "status">
): ClientFlagMode =>
  client.blacklistMode ?? (client.isBlacklisted || client.status === "blacklist" ? "on" : "auto");

const flag = (mode: ClientFlagMode, ruleMatches: boolean): { on: boolean; source?: FlagSource } =>
  mode === "on"
    ? { on: true, source: "manual" }
    : mode === "off"
      ? { on: false }
      : ruleMatches
        ? { on: true, source: "rule" }
        : { on: false };

/** Discount from the client card (0-100 %), ignoring anything else. */
const manualPercent = (client: Pick<Client, "discount">) => {
  const value = Number(client.discount ?? 0);
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
};

export function getClientStats(
  client: Client,
  bookings: Booking[],
  today: string,
  rules: ClientRules = DEFAULT_CLIENT_RULES
): ClientStats {
  const completed = bookings.filter(
    (booking) => booking.status === "completed" && booking.date <= today
  );
  const upcoming = bookings
    .filter((booking) => upcomingStatuses.has(booking.status) && booking.date >= today)
    .map((booking) => booking.date)
    .sort();
  const visits = Math.max(client.visitsCount ?? 0, completed.length);
  const totalSpent = completed.reduce((sum, booking) => sum + (booking.totalPrice || 0), 0);
  const noShows = bookings.filter((booking) => booking.status === "no_show").length;
  const lastVisitDate = maxDate(
    client.lastVisitDate && client.lastVisitDate <= today ? client.lastVisitDate : undefined,
    ...completed.map((booking) => booking.date)
  );
  const nextBookingDate =
    upcoming[0] ??
    (client.nextBookingDate && client.nextBookingDate >= today ? client.nextBookingDate : undefined);
  const hasUpcoming = Boolean(nextBookingDate);

  const vip = flag(
    vipModeOf(client),
    rules.vipAuto &&
      ((rules.vipMinVisits > 0 && visits >= rules.vipMinVisits) ||
        (rules.vipMinSpent > 0 && totalSpent >= rules.vipMinSpent))
  );
  const blacklist = flag(
    blacklistModeOf(client),
    rules.blacklistAuto && rules.blacklistNoShows > 0 && noShows >= rules.blacklistNoShows
  );

  const candidates: Array<{ percent: number; source: DiscountSource }> = [
    { percent: manualPercent(client), source: "manual" as const },
    { percent: vip.on ? rules.vipDiscountPercent : 0, source: "vip" as const },
    {
      percent:
        client.birthdayGift && client.birthdayGift.validUntil >= today ? client.birthdayGift.percent : 0,
      source: "birthday" as const
    }
  ].filter((candidate) => candidate.percent > 0);
  // The largest discount wins; they do not add up.
  const discount = candidates.sort((a, b) => b.percent - a.percent)[0] ?? null;

  return {
    visits,
    totalSpent,
    noShows,
    lastVisitDate,
    hasUpcoming,
    nextBookingDate,
    segment: getActivitySegment(client, { visits, lastVisitDate, hasUpcoming }, today, rules),
    isVip: vip.on,
    vipSource: vip.source,
    isBlacklisted: blacklist.on,
    blacklistSource: blacklist.source,
    discount,
    retentionDue: isRetentionDue(client, bookings, lastVisitDate, hasUpcoming, today, rules.retentionYears)
  };
}

/** Last sign of the client: a visit, a booking or the card being created. */
export function isRetentionDue(
  client: Pick<Client, "createdAt">,
  bookings: Booking[],
  lastVisitDate: string | undefined,
  hasUpcoming: boolean,
  today: string,
  retentionYears: number
) {
  if (hasUpcoming || retentionYears <= 0) {
    return false;
  }
  const lastActivity = maxDate(lastVisitDate, ...bookings.map((booking) => booking.date), dateOf(client.createdAt));
  if (!lastActivity) {
    return false;
  }
  const [year, month, day] = today.split("-").map(Number);
  const limit = `${String(year - retentionYears).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return lastActivity < limit;
}

export function getActivitySegment(
  client: Pick<Client, "status" | "createdAt">,
  stats: { visits: number; lastVisitDate?: string; hasUpcoming: boolean },
  today: string,
  rules: Pick<ClientRules, "newClientDays" | "activeDays" | "lostDays"> = DEFAULT_CLIENT_RULES
): ActivitySegment {
  // A segment the doctor set by hand wins over the computed one. "new" is not
  // one of them: every online booking creates its client with status "new",
  // so it would never go away.
  if (client.status === "sleeping" || client.status === "lost") {
    return client.status;
  }
  if (client.status === "inactive") {
    return "lost";
  }

  const createdDaysAgo = daysBetweenDates(dateOf(client.createdAt), today);
  if (stats.visits <= 1 && createdDaysAgo <= rules.newClientDays) {
    return "new";
  }
  if (stats.hasUpcoming) {
    return "active";
  }
  if (!stats.lastVisitDate) {
    // Never visited and not new any more: needs a follow-up.
    return "sleeping";
  }

  const inactiveDays = daysBetweenDates(stats.lastVisitDate, today);
  if (inactiveDays <= rules.activeDays) {
    return "active";
  }
  return inactiveDays > rules.lostDays ? "lost" : "sleeping";
}

/** Bookings grouped by client id; bookings without clientId are matched by phone. */
export function groupBookingsByClient(clients: Client[], bookings: Booking[]) {
  const phoneToClientId = new Map(clients.map((client) => [client.normalizedPhone, client.id]));
  const map = new Map<string, Booking[]>();

  for (const booking of bookings) {
    const clientId = booking.clientId || phoneToClientId.get(booking.phone);
    if (!clientId) {
      continue;
    }
    const list = map.get(clientId);
    if (list) {
      list.push(booking);
    } else {
      map.set(clientId, [booking]);
    }
  }

  return map;
}

/** Share of `count` in `total` as a whole percent (0 when there is nothing). */
export const percentOf = (count: number, total: number) =>
  total > 0 ? Math.round((count / total) * 100) : 0;

export type RankedClient = {
  client: Client;
  stats: ClientStats;
  rank: number;
};

/**
 * Activity rating: most completed visits first, then the larger total, then
 * the more recent visit. Clients without a visit and blacklisted clients are
 * not ranked. Equal visits and totals share a rank ("1, 2, 2, 4").
 */
export function rankClients(
  clients: Client[],
  bookingsByClient: Map<string, Booking[]>,
  today: string,
  rules: ClientRules = DEFAULT_CLIENT_RULES
): RankedClient[] {
  const entries = clients
    .map((client) => ({
      client,
      stats: getClientStats(client, bookingsByClient.get(client.id) ?? [], today, rules)
    }))
    .filter((entry) => entry.stats.visits > 0 && !entry.stats.isBlacklisted)
    .sort(
      (a, b) =>
        b.stats.visits - a.stats.visits ||
        b.stats.totalSpent - a.stats.totalSpent ||
        (b.stats.lastVisitDate ?? "").localeCompare(a.stats.lastVisitDate ?? "") ||
        a.client.fullName.localeCompare(b.client.fullName)
    );

  const ranked: RankedClient[] = [];
  entries.forEach((entry, index) => {
    const previous = ranked[index - 1];
    const tied =
      previous &&
      previous.stats.visits === entry.stats.visits &&
      previous.stats.totalSpent === entry.stats.totalSpent;
    ranked.push({ ...entry, rank: tied ? previous.rank : index + 1 });
  });

  return ranked;
}

/** Stats for every client, keyed by id (one pass over the bookings). */
export function statsForClients(
  clients: Client[],
  bookings: Booking[],
  today: string,
  rules: ClientRules = DEFAULT_CLIENT_RULES
): Record<string, ClientStats> {
  const grouped = groupBookingsByClient(clients, bookings);
  return Object.fromEntries(
    clients.map((client) => [client.id, getClientStats(client, grouped.get(client.id) ?? [], today, rules)])
  );
}

/** How many top clients get the "top" badge in the list. */
export const TOP_CLIENTS_COUNT = 10;

/** The date `days` before `today`; handy for building "N days ago" data. */
export const daysAgo = (today: string, days: number) => addDays(today, -days);

/** Checks a rules update: the day thresholds must grow, percents stay 0-100. */
export function validateClientRules(rules: ClientRules): string | null {
  if (!(rules.newClientDays >= 1 && rules.activeDays >= 1 && rules.lostDays > rules.activeDays)) {
    return "client_rules_invalid";
  }
  const percents = [rules.vipDiscountPercent, rules.birthdayDiscountPercent];
  if (percents.some((value) => value < 0 || value > 100)) {
    return "client_rules_invalid";
  }
  return null;
}

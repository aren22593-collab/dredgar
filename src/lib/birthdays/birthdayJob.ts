import { addDays } from "@/lib/availability/time";
import { isBirthdayOn } from "@/lib/clients/birthdays";
import {
  getClientStats,
  groupBookingsByClient,
  resolveClientRules
} from "@/lib/clients/clientSegments";
import { appRepository } from "@/lib/repositories/appRepository";
import { canReceiveMarketing, sendClientMessage } from "@/lib/sms/smsService";
import { formatMessageDate } from "@/lib/sms/templates";
import { sendDoctorMessage } from "@/lib/telegram/doctorBot";
import { utcToClinic } from "@/lib/time/clinicTime";
import type { AppData, Client, ClientRules } from "@/types/domain";

/**
 * Birthdays, every morning (a morning job of the scheduler):
 * - each client with a birthday today gets a birthday discount
 *   (settings: 10 % for 14 days by default) - the doctor sees it at booking;
 * - the greeting with that discount goes to the client's channel, when the
 *   automatic greeting is on and the client did not refuse offers (STOP or
 *   the checkbox on the site) and is not on the blacklist;
 * - the doctor's bot gets the list: today and the next 3 days.
 * Each client is greeted once a year.
 */

/** How far ahead the doctor sees upcoming birthdays. */
export const BIRTHDAY_LOOKAHEAD_DAYS = 3;

export type BirthdayPlan = {
  today: Client[];
  soon: Array<{ client: Client; date: string }>;
};

export function findBirthdays(clients: Client[], today: string): BirthdayPlan {
  const soon: BirthdayPlan["soon"] = [];
  for (let offset = 1; offset <= BIRTHDAY_LOOKAHEAD_DAYS; offset += 1) {
    const date = addDays(today, offset);
    clients
      .filter((client) => isBirthdayOn(client.birthDate, date))
      .forEach((client) => soon.push({ client, date }));
  }
  return { today: clients.filter((client) => isBirthdayOn(client.birthDate, today)), soon };
}

/** The birthday discount for this year: percent and last day (inclusive). */
export function birthdayGiftFor(today: string, rules: ClientRules) {
  return {
    year: Number(today.slice(0, 4)),
    percent: rules.birthdayDiscountPercent,
    validUntil: addDays(today, Math.max(1, rules.birthdayDiscountDays) - 1)
  };
}

const ageOn = (birthDate: string | undefined, date: string) => {
  const year = Number(birthDate?.slice(0, 4));
  return Number.isInteger(year) && year > 1900 && birthDate!.length >= 10
    ? Number(date.slice(0, 4)) - year
    : undefined;
};

/** The doctor's morning message about birthdays, or null when there are none. Pure. */
export function buildBirthdayDoctorText(
  data: AppData,
  plan: BirthdayPlan,
  today: string,
  greeted: Set<string>
): string | null {
  if (!plan.today.length && !plan.soon.length) {
    return null;
  }

  const rules = resolveClientRules(data.settings);
  const grouped = groupBookingsByClient(data.clients, data.bookings);
  const describe = (client: Client, date: string) => {
    const stats = getClientStats(client, grouped.get(client.id) ?? [], today, rules);
    const age = ageOn(client.birthDate, date);
    return [
      `• ${client.fullName}`,
      age ? `, ${age}` : "",
      stats.isVip ? " ⭐ VIP" : "",
      stats.visits ? ` · визитов: ${stats.visits}` : "",
      ` · ${client.normalizedPhone}`
    ].join("");
  };

  const lines = ["🎂 Ծննդյան օրեր / Дни рождения", ""];
  if (plan.today.length) {
    lines.push(`Сегодня, ${formatMessageDate(today)}:`);
    for (const client of plan.today) {
      lines.push(describe(client, today));
      lines.push(
        greeted.has(client.id)
          ? `   поздравление со скидкой ${rules.birthdayDiscountPercent}% отправлено`
          : client.marketingConsent !== true
            ? "   нет согласия на поздравления — автоматически не поздравляли, можно поздравить лично"
            : "   поздравление не отправлено автоматически — можно поздравить лично"
      );
    }
    if (rules.birthdayDiscountPercent > 0) {
      lines.push(
        `Скидка ${rules.birthdayDiscountPercent}% действует до ${formatMessageDate(
          birthdayGiftFor(today, rules).validUntil
        )} — она видна при записи.`
      );
    }
    lines.push("");
  }
  if (plan.soon.length) {
    lines.push("Скоро:");
    for (const { client, date } of plan.soon) {
      lines.push(`${describe(client, date)} — ${formatMessageDate(date)}`);
    }
  }
  return lines.join("\n").trim();
}

/** Morning job: discounts, greetings and the doctor's list. Returns who was greeted. */
export async function runBirthdayMorning(now: Date = new Date()): Promise<string[]> {
  const today = utcToClinic(now).date;
  const year = Number(today.slice(0, 4));
  let data = await appRepository.getData();
  const rules = resolveClientRules(data.settings);
  // Archived clients are out of the lists: no greeting, not in the doctor's list.
  const plan = findBirthdays(data.clients.filter((client) => !client.archivedAt), today);
  const greeted = new Set<string>();

  for (const client of plan.today) {
    // Once a year: a restart or a second run on the same day changes nothing.
    if (client.birthdayGift?.year === year) {
      greeted.add(client.id);
      continue;
    }

    const gift = rules.birthdayDiscountPercent > 0 ? birthdayGiftFor(today, rules) : undefined;
    await appRepository.updateData((current) => ({
      ...current,
      clients: current.clients.map((item) =>
        item.id === client.id ? { ...item, birthdayGift: gift ?? { year, percent: 0, validUntil: today } } : item
      )
    }));

    const grouped = groupBookingsByClient(data.clients, data.bookings);
    const stats = getClientStats(client, grouped.get(client.id) ?? [], today, rules);
    const greet =
      data.settings.smsBirthdayAutoSendEnabled !== false &&
      Boolean(gift) &&
      canReceiveMarketing(client) &&
      !stats.isBlacklisted;

    if (greet && gift) {
      const result = await sendClientMessage({
        type: "birthday",
        client,
        variables: {
          discount: `${gift.percent}%`,
          validUntil: formatMessageDate(gift.validUntil)
        },
        dedupe: false
      });
      if (result.item) {
        greeted.add(client.id);
      }
    }
  }

  data = await appRepository.getData();
  const text = buildBirthdayDoctorText(data, plan, today, greeted);
  if (text) {
    await sendDoctorMessage(text);
  }
  return [...greeted];
}

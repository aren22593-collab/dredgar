import { markUnansweredReminders } from "@/lib/attendance/attendance";
import { runBirthdayMorning } from "@/lib/birthdays/birthdayJob";
import { sendMorningSummary } from "@/lib/reports/doctorReports";
import { minutesFromTime } from "@/lib/availability/time";
import { autoCompletePastBookings } from "@/lib/bookings/autoCompleteBookings";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { holdLease } from "@/lib/storage/dataFile";
import { getStorageDirectory } from "@/lib/storage/storageDirectory";
import { appRepository } from "@/lib/repositories/appRepository";
import { syncGoogleCalendarThrottled } from "@/lib/google/calendarSync";
import { syncInstagramThrottled } from "@/lib/instagram/instagramSync";
import { createDueReminders, dispatchDueMessages } from "@/lib/sms/smsService";
import { releaseImportReminderMarks } from "@/lib/scheduler/reminders";
import { utcToClinic } from "@/lib/time/clinicTime";
import type { Settings } from "@/types/domain";
import { messagingTimes } from "./quietHours";

/**
 * The in-process scheduler: one timer in the Next.js server, no external
 * cron. Every minute it backs up the data (once a day), closes finished
 * visits, creates due reminders, runs the morning jobs (once a day, when the
 * quiet hours end) and sends what is due. Each step is isolated: one failing
 * step never stops the others.
 *
 * The hosting may run several server processes: a lease file lets only one of
 * them work, otherwise a client could get the same reminder twice. When that
 * process ends, another takes over within LEASE_MS.
 */

export type MorningJob = {
  name: string;
  run: (context: { now: Date; date: string }) => Promise<unknown>;
};

/** Jobs run once per clinic day when the quiet hours end (morning), in this order. */
const morningJobs: MorningJob[] = [
  // Reminders still unanswered on the visit day become "no answer".
  { name: "noAnswer", run: ({ now }) => markUnansweredReminders(now) },
  // Then the doctor gets the day: confirmed / cancelled and why / no answer.
  { name: "doctorSummary", run: ({ now }) => sendMorningSummary(now) },
  // Birthday discounts and greetings, and the list for the doctor.
  { name: "birthdays", run: ({ now }) => runBirthdayMorning(now) }
];

/** Whether the morning jobs should run now: after the quiet hours end, once a day. */
export function isMorningRunDue(
  now: Date,
  settings: Settings,
  lastMorningRunDate: string | undefined
): boolean {
  const clinicNow = utcToClinic(now);
  const { quietHoursEnd } = messagingTimes(settings);
  return (
    lastMorningRunDate !== clinicNow.date &&
    clinicNow.minutes >= minutesFromTime(quietHoursEnd)
  );
}

async function runMorningJobs(now: Date) {
  const data = await appRepository.getData();

  if (!isMorningRunDue(now, data.settings, data.schedulerState.lastMorningRunDate)) {
    return [];
  }

  const date = utcToClinic(now).date;
  // Marked before the jobs run: a job that keeps failing must not send the
  // doctor the same summary every minute.
  await appRepository.updateData((current) => ({
    ...current,
    schedulerState: { ...current.schedulerState, lastMorningRunDate: date }
  }));

  const done: string[] = [];
  for (const job of morningJobs) {
    try {
      await job.run({ now, date });
      done.push(job.name);
    } catch (error) {
      console.error(`[scheduler] morning job "${job.name}" failed`, {
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  }
  return done;
}

/** Takes the Bumpix import's reminder marks off once (see releaseImportReminderMarks). */
async function releaseImportReminderMarksOnce(now: Date): Promise<number> {
  if ((await appRepository.getData()).settings.importedReminderMarksReleasedAt) return 0;
  let released = 0;
  await appRepository.updateData((data) => {
    const result = releaseImportReminderMarks(data, now);
    released = result.released;
    return result.data;
  });
  if (released) console.info(`[scheduler] released ${released} imported reminder marks`);
  return released;
}

export type SchedulerTickResult = Record<string, unknown>;

/** One pass of every job. Safe to call at any time (also from the admin). */
export async function runSchedulerTick(now: Date = new Date()): Promise<SchedulerTickResult> {
  const result: SchedulerTickResult = {};
  const step = async (name: string, run: () => Promise<unknown>) => {
    try {
      result[name] = await run();
    } catch (error) {
      result[name] = "failed";
      console.error(`[scheduler] ${name} failed`, {
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  };

  await step("backup", async () => (await appRepository.backupDaily(utcToClinic(now).date)).status);
  await step("autoComplete", async () => (await autoCompletePastBookings(now)).completedBookingIds.length);
  await step("importMarks", () => releaseImportReminderMarksOnce(now));
  await step("reminders", () => createDueReminders(now));
  await step("morning", () => runMorningJobs(now));
  await step("sent", () => dispatchDueMessages(now));
  // Google Calendar both ways, every 2 minutes (lib/google/calendarSync.ts).
  // Last, so a slow Google never holds up reminders and messages.
  await step("googleSync", () => syncGoogleCalendarThrottled(now));
  // New Instagram posts become hidden blog drafts, every 5 minutes.
  await step("instagram", () => syncInstagramThrottled(now));

  return result;
}

const TICK_MS = 60 * 1000;
const LEASE_MS = 3 * 60 * 1000;

type SchedulerGlobal = typeof globalThis & {
  __edgarScheduler?: { timer: NodeJS.Timeout; running: boolean; owner: string };
};

/**
 * Starts the timer once per process (dev reloads keep the first one).
 * SCHEDULER_ENABLED=false turns it off, e.g. for tests on fixed data.
 */
export function startScheduler() {
  if ((process.env.SCHEDULER_ENABLED ?? "").trim() === "false") {
    console.info("[scheduler] disabled by SCHEDULER_ENABLED=false");
    return;
  }

  const holder = globalThis as SchedulerGlobal;
  if (holder.__edgarScheduler) {
    return;
  }

  const state = { running: false, owner: randomUUID(), timer: undefined as unknown as NodeJS.Timeout };
  const tick = async () => {
    // A slow pass (network) must not overlap with the next one.
    if (state.running) {
      return;
    }
    state.running = true;
    const lease = () => holdLease(path.join(getStorageDirectory(), "scheduler-lease.json"), state.owner, LEASE_MS);
    let renewing: NodeJS.Timeout | undefined;
    try {
      if (!(await lease())) {
        return;
      }
      // A long pass (many messages) keeps the lease.
      renewing = setInterval(() => void lease().catch(() => undefined), TICK_MS);
      renewing.unref();
      await runSchedulerTick();
    } catch (error) {
      console.error("[scheduler] pass failed", { error: error instanceof Error ? error.message : "Unknown error" });
    } finally {
      clearInterval(renewing);
      state.running = false;
    }
  };

  state.timer = setInterval(() => void tick(), TICK_MS);
  state.timer.unref();
  holder.__edgarScheduler = state;
  void tick();
  console.info("[scheduler] started: every minute");
}

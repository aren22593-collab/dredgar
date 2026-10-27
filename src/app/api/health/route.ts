import { ok } from "@/lib/api/responses";
import { startScheduler } from "@/lib/scheduler/scheduler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * For uptime checks and for a cron job on hosting that stops idle apps
 * (cPanel / Passenger): the request wakes the process, and the scheduler
 * (reminders, messages, backups) is started if it is not running yet.
 * Says nothing about the data.
 */
export async function GET() {
  startScheduler();
  return ok({ ok: true });
}

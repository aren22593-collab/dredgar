/**
 * Runs once when the Next.js server starts: checks the data file and starts
 * the in-process scheduler (daily backup, closing finished visits, reminders,
 * morning jobs, sending due messages - see src/lib/scheduler/scheduler.ts).
 */
export async function register() {
  // Only in the Node.js server, and never while `next build` runs: the build
  // must not touch storage/app-data.json.
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  ) {
    return;
  }

  const { appRepository } = await import("@/lib/repositories/appRepository");

  try {
    // Reading the data first reports a damaged file at startup (see readData);
    // the scheduler is not started on damaged data.
    await appRepository.getData();
  } catch {
    return;
  }

  const { startScheduler } = await import("@/lib/scheduler/scheduler");
  startScheduler();
}

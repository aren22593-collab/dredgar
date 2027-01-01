/** Used only by multiProcess.test.ts: a separate server process that adds `count` notes one by one. */
import { appRepository } from "@/lib/repositories/appRepository";
import type { CalendarNote } from "@/types/domain";

async function main() {
  const [name, count] = process.argv.slice(2);
  await appRepository.getData();
  for (let i = 0; i < Number(count); i += 1) {
    await appRepository.updateData((data) => ({
      ...data,
      calendarNotes: [...data.calendarNotes, { id: `${name}-${i}`, date: "2027-01-01", text: "x" } as CalendarNote]
    }));
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  }
);

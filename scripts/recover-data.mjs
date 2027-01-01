/**
 * Saves records that one server process wrote and another overwrote.
 *   collect <minutes>  watches the data file and gathers every record ever seen in it
 *   apply              adds the gathered records that the data file misses (newest version of each)
 *   report             counts, and bookings that are only in older copies
 * Prints ids, dates and statuses only.
 */
import fs from "node:fs";
import path from "node:path";

const HOME = process.env.RECOVER_HOME || "/home/dredgar";
const DATA = path.join(process.env.STORAGE_DIR || path.join(HOME, "edgar-storage"), "app-data.json");
const DIR = path.join(HOME, "recover");
const UNION = path.join(DIR, "union.json");
const KEYS = ["bookings", "clients", "smsQueue", "smsLogs", "clientNotes", "clientProcedureRecords", "calendarNotes", "clientPhotos"];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const read = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};
const stamp = (item) => item.updatedAt || item.sentAt || item.createdAt || "";
const write = (file, data) => {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
};

/** Records of `from` that `into` misses or has an older version of. */
export function merge(into, from) {
  const added = {};
  for (const key of KEYS) {
    const list = into[key] ?? [];
    const index = new Map(list.map((item, i) => [item.id, i]));
    for (const item of from[key] ?? []) {
      if (!item?.id) continue;
      const at = index.get(item.id);
      if (at === undefined) {
        list.push(item);
        index.set(item.id, list.length - 1);
        (added[key] ??= []).push(item);
      } else if (stamp(item) > stamp(list[at])) {
        list[at] = item;
        (added[key] ??= []).push(item);
      }
    }
    into[key] = list;
  }
  return added;
}
const show = (added) => {
  for (const [key, items] of Object.entries(added)) {
    console.log(`  ${key}: ${items.length}`);
    if (key === "bookings") for (const b of items) console.log(`    ${b.id} ${b.status} ${b.date} ${b.startTime} created ${b.createdAt}`);
  }
};

const mode = process.argv[2];
fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });

if (mode === "collect") {
  const until = Date.now() + Number(process.argv[3] || 5) * 60_000;
  let last = "";
  console.log("collect from", new Date().toISOString());
  while (Date.now() < until && !fs.existsSync(path.join(DIR, "stop"))) {
    const info = fs.statSync(DATA, { throwIfNoEntry: false });
    const now = info ? `${info.ino}:${info.mtimeMs}` : last;
    if (now !== last) {
      const data = read(DATA);
      if (data) {
        last = now;
        const union = read(UNION) ?? Object.fromEntries(KEYS.map((key) => [key, []]));
        const first = !union.bookings.length;
        const added = merge(union, data);
        if (Object.keys(added).length) {
          write(UNION, union);
          console.log(new Date().toISOString(), `file had ${data.bookings.length} bookings; union ${union.bookings.length}`);
          if (!first) show(added);
        }
      }
    }
    await sleep(700);
  }
}

if (mode === "apply") {
  const union = read(UNION);
  const lock = `${DATA}.lock`;
  if (!union) {
    console.log("NOTHING_TO_RECOVER");
  } else {
    for (let i = 0; i < 300; i += 1) {
      try {
        fs.mkdirSync(lock);
        break;
      } catch {
        await sleep(50);
      }
    }
    try {
      const data = read(DATA);
      if (!data) throw new Error("data file unreadable");
      fs.copyFileSync(DATA, path.join(DIR, `before-apply-${Date.now()}.json`));
      const added = merge(data, union);
      // The app keeps the newest bookings first.
      data.bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      write(DATA, data);
      console.log("RECOVERED");
      show(added);
      fs.renameSync(UNION, path.join(DIR, `union-applied-${Date.now()}.json`));
    } finally {
      fs.rmSync(lock, { recursive: true, force: true });
    }
  }
}

if (mode === "report") {
  const known = new Set([...(read(UNION)?.bookings ?? []), ...(read(DATA)?.bookings ?? [])].map((b) => b.id));
  const lost = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/app-data.*\.json/.test(entry.name)) {
        const data = read(file);
        if (!data) console.log("  not readable:", file);
        for (const b of data?.bookings ?? []) if (!known.has(b.id)) lost.set(b.id, { ...b, file });
      }
    }
  };
  for (const dir of [path.join(HOME, "data-before-deploy"), path.dirname(DATA)]) if (fs.existsSync(dir)) walk(dir);
  console.log(`report: known ${known.size}, only in older copies ${lost.size}`);
  for (const b of lost.values()) console.log(`  ${b.id} ${b.status} ${b.date} ${b.startTime} created ${b.createdAt} in ${b.file}`);
}

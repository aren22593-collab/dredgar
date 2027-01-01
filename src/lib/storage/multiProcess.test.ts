import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { holdLease, withFileLock } from "./dataFile";

const run = promisify(execFile);
let dir = "";
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "edgar-mp-"));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("several server processes on one data file", () => {
  it("lose nothing when they write at the same time", async () => {
    const env = { ...process.env, STORAGE_DIR: dir, NODE_ENV: "production" as const };
    const tsx = path.resolve("node_modules/tsx/dist/cli.mjs");
    const start = (name: string, count: number) =>
      run(process.execPath, [tsx, path.resolve("src/lib/storage/multiProcess.worker.ts"), name, String(count)], { env, timeout: 60_000 });
    // The file exists, as on the live server.
    await start("first", 1);
    await Promise.all(["a", "b", "c"].map((name) => start(name, 15)));
    const data = JSON.parse(await readFile(path.join(dir, "app-data.json"), "utf-8")) as { calendarNotes: Array<{ id: string }> };
    expect(new Set(data.calendarNotes.map((note) => note.id)).size).toBe(46);
  }, 90_000);

  it("take a lock left by a killed process", async () => {
    const file = path.join(dir, "x.json");
    await mkdir(`${file}.lock`);
    const old = new Date(Date.now() - 60_000);
    await utimes(`${file}.lock`, old, old);
    await expect(withFileLock(file, async () => "ok")).resolves.toBe("ok");
  });

  it("only one holds the scheduler lease, until it runs out", async () => {
    const file = path.join(dir, "lease.json");
    const results = await Promise.all(["a", "b", "c"].map((owner) => holdLease(file, owner, 1000, 0)));
    expect(results.filter(Boolean)).toHaveLength(1);
    const owner = ["a", "b", "c"][results.indexOf(true)];
    expect(await holdLease(file, owner, 1000, 500)).toBe(true);
    expect(await holdLease(file, "other", 1000, 1400)).toBe(false);
    expect(await holdLease(file, "other", 1000, 1600)).toBe(true);
  });
});

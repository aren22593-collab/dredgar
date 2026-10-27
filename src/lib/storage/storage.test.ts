import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backupsToPrune, createDailyBackup } from "./backups";
import { BackupDecryptionError, decryptBackup } from "./backupCrypto";
import { StorageCorruptedError, parseDataFile, writeFileAtomic } from "./dataFile";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "edgar-storage-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("parseDataFile", () => {
  it("accepts a JSON object", () => {
    expect(parseDataFile('{"clients":[]}', "x")).toEqual({ clients: [] });
  });

  it.each(["", "{", '{"clients": [', "[]", '"text"', "null"])(
    "treats %j as a damaged file",
    (raw) => {
      expect(() => parseDataFile(raw, "x")).toThrow(StorageCorruptedError);
    }
  );
});

describe("writeFileAtomic", () => {
  it("replaces the file and leaves no temp files behind", async () => {
    const file = path.join(dir, "app-data.json");
    await writeFile(file, "old");
    await writeFileAtomic(file, "new");
    expect(await readFile(file, "utf-8")).toBe("new");
    expect(await readdir(dir)).toEqual(["app-data.json"]);
  });
});

describe("daily backups", () => {
  it("keeps only the newest N copies", () => {
    const names = [
      "app-data-2026-10-01.json",
      "app-data-2026-10-03.json",
      "app-data-2026-10-02.json",
      "notes.txt"
    ];
    expect(backupsToPrune(names, 2)).toEqual(["app-data-2026-10-01.json"]);
  });

  it("makes one plain copy per day without a password and prunes old ones", async () => {
    const dataPath = path.join(dir, "app-data.json");
    const backupDirectory = path.join(dir, "backups");
    await writeFile(dataPath, '{"clients":[1]}');
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    for (const date of ["2026-10-01", "2026-10-02", "2026-10-03"]) {
      const result = await createDailyBackup({ dataPath, backupDirectory, date, keep: 2, password: "" });
      expect(result.status).toBe("created");
    }
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("NOT encrypted"));
    warn.mockRestore();
    const again = await createDailyBackup({ dataPath, backupDirectory, date: "2026-10-03", keep: 2, password: "x" });
    expect(again.status).toBe("exists");
    expect((await readdir(backupDirectory)).sort()).toEqual([
      "app-data-2026-10-02.json",
      "app-data-2026-10-03.json"
    ]);
    expect(await readFile(path.join(backupDirectory, "app-data-2026-10-03.json"), "utf-8")).toBe(
      '{"clients":[1]}'
    );
  });

  it("encrypts the copy with the password; without it the copy cannot be read", async () => {
    const dataPath = path.join(dir, "app-data.json");
    const backupDirectory = path.join(dir, "backups");
    const plain = '{"clients":[{"fullName":"Anna P","phone":"+37491555000"}]}';
    await writeFile(dataPath, plain);

    const result = await createDailyBackup({
      dataPath,
      backupDirectory,
      date: "2026-10-05",
      password: "correct horse battery staple"
    });
    expect(result).toMatchObject({ status: "created", encrypted: true });
    expect(await readdir(backupDirectory)).toEqual(["app-data-2026-10-05.json.enc"]);

    const content = await readFile(path.join(backupDirectory, "app-data-2026-10-05.json.enc"));
    expect(content.includes(Buffer.from("Anna P"))).toBe(false);
    expect(decryptBackup(content, "correct horse battery staple")).toBe(plain);
    expect(() => decryptBackup(content, "wrong password")).toThrow(BackupDecryptionError);

    // A changed byte is detected, not silently decrypted.
    const tampered = Buffer.from(content);
    tampered[tampered.length - 1] ^= 1;
    expect(() => decryptBackup(tampered, "correct horse battery staple")).toThrow(BackupDecryptionError);
  });

  it("counts plain and encrypted copies of one day as one when pruning", () => {
    expect(
      backupsToPrune(
        ["app-data-2026-10-01.json", "app-data-2026-10-02.json.enc", "app-data-2026-10-03.json.enc"],
        2
      )
    ).toEqual(["app-data-2026-10-01.json"]);
  });

  it("never backs up a damaged file", async () => {
    const dataPath = path.join(dir, "app-data.json");
    const backupDirectory = path.join(dir, "backups");
    await writeFile(dataPath, '{"clients": [');
    await expect(
      createDailyBackup({ dataPath, backupDirectory, date: "2026-10-01" })
    ).rejects.toThrow(StorageCorruptedError);
    expect(await readdir(backupDirectory)).toEqual([]);
  });

  it("does nothing when there is no data file yet", async () => {
    const result = await createDailyBackup({
      dataPath: path.join(dir, "missing.json"),
      backupDirectory: path.join(dir, "backups"),
      date: "2026-10-01"
    });
    expect(result.status).toBe("no-data");
  });
});

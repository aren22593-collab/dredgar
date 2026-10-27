import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Unit tests must never read or write the project's storage/ (real data):
// every test file gets its own empty temp folder unless it sets STORAGE_DIR.
process.env.STORAGE_DIR = mkdtempSync(path.join(os.tmpdir(), "edgar-unit-"));

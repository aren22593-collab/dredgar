// Moves the site to another Google calendar: node google-calendar-switch.mjs <calendar id> [app dir]
// Run every minute by a temporary cron line. It changes GOOGLE_CALENDAR_ID only after the new
// calendar really lets the app's service account write, and never prints secrets.
// Exit code 0 = switched now (restart the site), 2 = already done, 1 = not ready yet.
import { createSign } from "node:crypto";
import { copyFileSync, chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

const [target, appDir = process.cwd()] = process.argv.slice(2);
if (!/^[^\s@"'\\]+@[^\s@"'\\]+$/.test(target ?? "")) {
  console.log("BAD_CALENDAR_ID");
  process.exit(1);
}
const envFile = join(appDir, ".env.local");
const text = readFileSync(envFile, "utf8");
const env = parseEnv(text);
console.log(new Date().toISOString());
console.log(`SERVICE_ACCOUNT ${env.GOOGLE_CLIENT_EMAIL ?? "missing in .env.local"}`);
console.log(`CURRENT ${env.GOOGLE_CALENDAR_ID ?? "missing in .env.local"}`);
for (const file of [join(homedir(), "public_html/.htaccess"), join(appDir, ".htaccess")]) {
  if (existsSync(file)) {
    const lines = readFileSync(file, "utf8").split("\n").filter((line) => /GOOGLE_CALENDAR_ID/.test(line));
    for (const line of lines) console.log(`PANEL ${line.trim()}`);
  }
}

const base64Url = (value) => Buffer.from(value).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64Url(
  JSON.stringify({
    iss: env.GOOGLE_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now
  })
)}`;
const key = (env.GOOGLE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");
const assertion = `${unsigned}.${base64Url(createSign("RSA-SHA256").update(unsigned).sign(key))}`;
const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
});
if (!tokenResponse.ok) {
  console.log(`TOKEN_FAILED ${tokenResponse.status}`);
  process.exit(1);
}
const { access_token: token } = await tokenResponse.json();
const response = await fetch(
  `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(target)}/events?maxResults=1`,
  { headers: { Authorization: `Bearer ${token}` } }
);
const role = response.ok ? (await response.json()).accessRole : `none (${response.status})`;
console.log(`ACCESS ${target}: ${role}`);
if (role !== "writer" && role !== "owner") process.exit(1);
if (env.GOOGLE_CALENDAR_ID === target) {
  console.log("ALREADY_SWITCHED");
  process.exit(2);
}

const backup = `${envFile}.before-calendar-switch`;
if (!existsSync(backup)) {
  copyFileSync(envFile, backup);
  chmodSync(backup, 0o600);
}
const line = `GOOGLE_CALENDAR_ID=${target}`;
const next = /^GOOGLE_CALENDAR_ID=.*$/m.test(text)
  ? text.replace(/^GOOGLE_CALENDAR_ID=.*$/m, line)
  : `${text.replace(/\n?$/, "\n")}${line}\n`;
const check = parseEnv(next);
const changed = Object.keys({ ...env, ...check }).filter((name) => env[name] !== check[name]);
if (changed.join() !== "GOOGLE_CALENDAR_ID") {
  console.log(`REFUSED other lines would change: ${changed.join()}`);
  process.exit(1);
}
writeFileSync(envFile, next);
console.log("SWITCHED");

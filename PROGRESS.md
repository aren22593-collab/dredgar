# Progress — oct26-updates

Branch: `oct26-updates`. Data backup: `storage/snapshots/oct26-start/` (app-data.json, admin-sessions.json).

## Setup
- [x] Branch `oct26-updates` created from `master` (f36ab6c)
- [x] Database backed up to `storage/snapshots/oct26-start/`
- [x] Baseline: lint 0 problems, typecheck ok, tests 170/170 (21 files)

## Features
- [x] 1. Portfolio admin: filters, bulk upload, quick edit, reorder — commit 4cc3f39; unit tests (6) + 2 e2e pass
- [x] 2. Clinic address opens Google Maps everywhere — hero, footer, privacy policy, admin Settings; {{mapsLink}} in messages; e2e pass
- [x] 3. Google Calendar two-way sync — calendarSync.ts + 7 unit tests + e2e; real Google not reachable here (no keys), verified with a fake provider
- [x] 4. Incoming SMS auto-reply with booking link (1 per number / 24h) — smsAutoReply.ts, 4 unit tests, 1 e2e
- [x] 5. Group messages from Clients page with SMS fallback and per-client result — groupMessage.ts, 4 unit tests, 1 e2e
- [x] 6. Doctor-created booking: procedure search + category filter, default status confirmed — serviceSearch.ts, 3 unit tests, e2e extended
- [x] 7. Clients page: online vs doctor-added, bulk archive/restore, remove all inactive, blacklist — clientBulkActions.ts, 5 unit tests, 1 e2e
- [x] 8. Calendar: private notes; day off / change hours with affected-bookings notification — dayPlan.ts, calendarNotes.ts, 9 unit tests, 2 e2e

## Quality checks
- [x] Build, lint, tests; tests for new logic — lint 0, typecheck ok, build ok, unit 210/210, e2e 36/36 (commit df18795)
- [x] Parallel subagent reviews (code, security, e2e, Armenian texts) and fixes — 3 rounds; final: lint 0, typecheck ok, build ok, unit 220/220, e2e 65/65 (commit 1af074d)

## Deploy prep
- [x] DEPLOY.md — name.am cPanel (server.js, cron to /api/health), VPS alternative, env list, HTTPS, webhooks, backups
- [x] OWNER-TODO.md (Armenian) — checked by the text review (2 rounds)
- [x] SETUP-KEYS.md — every env variable used in the code is documented
- [ ] DONE.txt

## Log
- 2026-10-26: session 1 started; no PROGRESS.md/REPORT.md existed, so work starts from the beginning.
- Feature 1 done and verified (lint, typecheck, unit, e2e).
- Feature 2 done and verified.
- Feature 3 done and verified (unit with fake Google provider, e2e with seeded event).
- Feature 4 done and verified.
- Feature 5 done and verified.
- Feature 6 done and verified.
- Feature 7 done and verified.
- Session 2 (2026-10-26): feature 8 started. Server side done: DayOverride + CalendarNote data, availability/public form use per-date hours, `/api/admin/calendar/day-plan` (confirm step, cancel + "please rebook" message), `/api/admin/calendar/notes`; 9 unit tests pass. Next: calendar UI + e2e.
- Feature 8 done and verified: lint 0, typecheck ok, unit 210/210 (29 files), e2e 36/36 (fixed order-dependent inactive-count assertion in clients.spec). Next: quality checks (parallel subagent reviews).
- Quality check 1 done. Launching 4 parallel review subagents (code, security, e2e, Armenian texts); findings → fix.
- Session 3 (2026-10-27): found uncommitted review fixes from session 2 (cross-site write check in requireAdmin, X-Forwarded-For last hop, http(s)-only URLs, deleted portfolio photos moved out of public/, Armenian punctuation/texts, next 16.4.3 / zod 4.6.7, /api/health, review e2e specs, DEPLOY.md/SETUP-KEYS.md drafts). Session 2 review reports were lost (session limit). Verifying these fixes, committing, then re-running the 4 reviews.
- Session 3: verified session-2 fixes — lint 0, typecheck ok, unit 210/210, build ok, e2e 45/45 (3 tests fixed: week-view click raced the phone's switch to day view; two expected "sent" but messages are queued during quiet hours at night; one Russian text renamed). Committed. Next: re-run the 4 parallel reviews (session-2 reports were lost).
- Session 3: 4 review subagents launched (code, security, e2e, Armenian). Meanwhile: deploy docs.
- Session 3: server.js (cPanel/Passenger startup file, smoke-tested on a temp storage), DEPLOY.md finalized, OWNER-TODO.md (Armenian) written. Waiting for review reports.
- Session 3: security review received (1 high: public booking by phone overwrites existing client's channel/consent and hands out their Telegram link; medium: demo password from .env.example accepted, public booking SMS abuse, XFF-keyed login limit; low: STOP replies, forward throttle, input limits, login/logout CSRF). Fixing.
- Session 3: code review received (6: Google manual sync race, no Google timeout, portfolio bulk upload stale list, empty booking link in schedule-change msg, remove-inactive uses manual status, auto-reply reservation not released on error). Armenian review received (wording, en plurals, SMS length).
- Session 3: security fixes applied (existing-phone booking safety + Telegram link by SMS, demo password refused on real deployments, per-phone 3/day + site 30/hour booking limits, global login failure cap, login/logout cross-site check, STOP confirmed once, forward throttle, booking input max lengths). Now code-review fixes.
- Session 3: code-review fixes applied (Google sync lock + 15s timeout + runs last in tick, repair write bumps updatedAt; portfolio edits locked during bulk upload; day-plan result warns when PUBLIC_SITE_URL is missing; remove-inactive by visit dates; auto-reply slot freed on queue error). Now text fixes.
- Session 3: text fixes applied (hy wording/terminology, Armenian ․ in old strings, en plurals, ru wording, schedule-change SMS shortened to 2 parts, template name aligned).
- Session 3: unit tests added (createBookingRequest.test.ts: known phone not overwritten / Telegram link by SMS / new phone; second STOP no confirmation; global login limit; demo password refused with integrations). Caught and fixed: empty name replaced by phone. Waiting for the e2e agent before the full run.
- Session 3: e2e review received: 14 new tests (review3-*.spec.ts), 59/59 pass, no functional bugs. Issues: site-wide booking cap can block booking (DoS), Telegram offered without bot, phone-width table/list issues.
- Session 3: e2e follow-ups: site-wide cap now limits only the 'request received' SMS (bookings never refused for everyone); Telegram offered on the form only with the clients' bot (TELEGRAM_CLIENT_BOT_USERNAME); phone width: result tables no fixed width, modal title icons, procedure list not boxed. Running full checks.
- Session 3: full checks passed and the fixes were committed (18e26db).
- Session 4 (2026-10-27): resumed. Re-verifying lint/typecheck/unit on 18e26db, then review round 2 (4 parallel subagents on the round-1 fixes) until clean.
- Session 4: lint 0, typecheck ok, unit 215/215 (31 files). Review round 2 launched (code, security, e2e, Armenian). Meanwhile: checking DEPLOY.md / SETUP-KEYS.md / OWNER-TODO.md.
- Session 4: deploy docs checked: every env variable used in src/ and server.js is documented (added PORT and the old SMS_AUTO_SEND_ENABLED alias to DEPLOY.md §4).
- Session 4: code review round 2 received (2 medium: per-phone limit counts failed attempts; stranger's booking changes a known card's language/channel. 3 low: Telegram-link SMS not under site cap; Google repair races cancel/move; manual sync reports ok while scheduler syncs). Fixing.
- Session 4: security round 2 received (high: Telegram link still shown on the page for a known phone when no channel is sent; medium: new phone can be claimed via page link; response reveals whether a phone is a patient; low: link SMS outside site cap, per-phone lock-out, demo mode on fresh production). Armenian round 2: 7 text fixes. Decision: Telegram link always by SMS, same answer for every phone.
- Session 4: fixes applied: Telegram link always by SMS (never on the page, same answer for every phone, counts against the site SMS cap); known card keeps its language; per-phone limit counts only created bookings (limiter.release); Google repair deletes an event created for a booking moved/cancelled meanwhile; 'Sync now' waits for a running sync; production build not in demo mode unless DEMO_MODE=true. Unit tests added. Now: text fixes.
- Session 4: text fixes applied; REPORT.md session 4 written; SETUP-KEYS.md notes Telegram link goes by SMS. lint 0, unit 219/219; typecheck error only in the e2e agent's in-progress spec. Waiting for the e2e agent, then update review3-public.spec (expects the old on-page link) and run the full e2e.
- Session 4: e2e round 2 received: 59/59 existing pass; 7 new tests (review4-*); real bug: group-message and day-hours result tables overflow at 390px with long names/statuses. Fixing, plus typecheck error in review4-no-telegram-bot.spec.
- Session 4: result tables wrap on phones (fixed columns, overflow-wrap); review4 spec typed. lint 0, typecheck ok. Running build + full e2e.
- Session 4: build ok, e2e 65/65 (incl. 7 new review4 tests), unit 219/219. Committing.
- Session 4: committed 3c02aee. Review round 3 launched on the round-2 diff (code+security, texts).
- Session 4: text round 3: 3 small fixes (ru «по SMS», en wording, comma in OWNER-TODO.md) applied.
- Session 4: code/security round 3: 2 findings fixed — a booking moved during the Google repair call now gets its event moved (not deleted: a deleted fixed id cannot be created again); ADMIN_PASSWORD=demo-edgar refused on a production build without DEMO_MODE=true. lint 0, typecheck ok, unit 220/220. Running build + full e2e.
- Session 4: build ok, e2e 65/65, unit 220/220, lint 0. Round 3 fixes small and covered by new tests → reviews considered clean (decision logged). Committing; then deploy docs + DONE.txt.
- Session 4: DONE.txt created; deploy docs, REPORT.md, PROGRESS.md and TASKS.md committed. All tasks done.

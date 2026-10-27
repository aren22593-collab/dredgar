# Owner task list - Dr. Edgar booking app (owner is AWAY - work fully autonomously)

## Rules
- Never ask questions. If something is ambiguous, choose the most reasonable option and log the decision in REPORT.md.
- First: create git branch `oct26-updates` (if not on it) and back up the database file(s). Commit after each finished feature. Do NOT push. Do NOT delete real client data.
- Track progress in PROGRESS.md (mark [x] only when done AND verified). Every new session: read TASKS.md, PROGRESS.md, REPORT.md first, continue where it stopped.
- All UI text in Armenian, matching the existing style. Keep all existing features working.
- Anything needing owner keys/accounts (Google OAuth, SMS gateway, WhatsApp, Telegram): implement fully via env variables, document setup in SETUP-KEYS.md, and the app must work gracefully when a key is missing.

## Features
1. Portfolio (admin): add filters (procedure/category, date etc.) and make adding/editing/deleting/reordering works much easier for the doctor (bulk upload, quick edit). General improvements welcome.
2. Clinic address: everywhere it is shown, clicking it opens Google Maps (Maps app on phones) via https://www.google.com/maps/search/?api=1&query=...
3. Google Calendar sync: events the doctor adds/changes/deletes in his Google Calendar appear in the app calendar (as blocked time / notes); app bookings go to Google Calendar. Two-way, no duplicates, no loops. If it already exists, verify and fix.
4. Incoming SMS: when a client replies to any SMS from the app, auto-reply with an SMS in Armenian meaning "You can book using this link: <booking link>". Max once per number per 24h (no reply loops).
5. Group messages: Clients page -> filter (e.g. sleeping/inactive) -> checkboxes to select some or all -> "Send message" -> doctor writes text -> each client gets it via the channel they chose at booking (Telegram / WhatsApp / SMS). If that channel fails or is unavailable (client never started the Telegram bot, WhatsApp 24h window etc.), fall back to SMS. Show delivery result per client.
6. Doctor creates a booking himself: procedure picker with a search field and category filters. Status default is ALWAYS "confirmed"; doctor can switch it to unconfirmed manually.
7. Clients page: separate clients who booked online from clients added by the doctor (tabs or filter). Bulk actions on selected clients: remove (soft delete/archive, confirmation, restorable), remove all inactive clients, add to blacklist. Owner's note was short - interpret sensibly and log interpretation in REPORT.md.
8. Calendar: (a) button to add private personal notes to any day/time (doctor only); (b) button to make any day non-working or change that day's working hours. If bookings fall in the affected time, list them and (after doctor confirms) send each client a message via their channel that the appointment must be moved, with a rebooking link.

## Quality checks (after all features)
- Run build, linter, all tests; add tests for new logic.
- Launch several independent subagents in parallel: (1) code review/bugs, (2) security (admin auth, input validation, secrets, SQL injection, XSS, rate limits), (3) end-to-end test of every feature as the doctor and as a client, incl. mobile width, (4) Armenian texts and UI consistency. Fix everything found, then review again until clean.

## Deploy prep (last)
- Owner will buy a .am domain + 20 GB shared hosting at name.am (maybe VPS later). Check whether the stack (and the Telegram bot / scheduled reminders that need a long-running process) can run on cPanel shared hosting. Write DEPLOY.md: exact steps for name.am, alternative for a cheap VPS, env variable list, HTTPS, webhooks (Telegram, SMS gateway, Google), backups.
- Write OWNER-TODO.md IN ARMENIAN: a short list of only what the owner must buy/do himself.
- When everything is done and verified, create DONE.txt.

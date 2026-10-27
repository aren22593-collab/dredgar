# Report — oct26-updates (owner away; decisions made autonomously)

Each entry: decision and reason.

## Session 1 — 2026-10-26
- No PROGRESS.md / REPORT.md existed, so all tasks start from scratch on new branch `oct26-updates`.
- "Database" = the JSON data file `storage/app-data.json` (plus `admin-sessions.json`). Copied to
  `storage/snapshots/oct26-start/`. `storage/` is git-ignored (personal data), so the backup stays local only.

### Feature 1 — Portfolio
- Photos got three optional fields: `category` (procedure category), `serviceId` (procedure) and `date`.
  Older photos have none until edited; the "No category" filter finds them.
- Filters: caption search (all languages), category, procedure, shown/hidden, date range, "needs attention"
  (who-is-in-the-photo not chosen).
- Bulk upload: several files (button or drag-and-drop). The doctor must first choose who is in the photos
  (the portfolio-consent rule stays); caption auto-fills with the procedure name, else the category name,
  in all three languages. Uploads go one by one with a progress counter; failed files are listed by name.
- Quick edit inside the card (captions, category, procedure, date, subject); full edit form kept.
- Reorder: drag a card (desktop) or arrows (earlier/later, first/last; work on phones). With filters on,
  arrows move past the visible neighbour; hidden-by-filter items keep their places. Orders renumber 1..n.
- Bulk: select shown / single, show, hide, set category, delete. Delete always asks for confirmation.
- Deleted or replaced uploaded images are MOVED to `<storage>/portfolio-deleted/` (not erased, no longer served; changed in the review) so a
  mistaken delete can be undone by hand.

### Feature 2 — Address → Google Maps
- The address is shown on the landing hero, the footer and the privacy policy: all are now links to
  `https://www.google.com/maps/search/?api=1&query=<address in the page language>`, opened in a new tab
  (phones hand this URL to the Maps app). Admin Settings shows a "Check in Google Maps" link under each
  language's address so the doctor can verify the pin.
- Messages are plain text, so a link can't be "clicked on the address" there: added template variables
  `{{mapsLink}}` and `{{bookingLink}}` (the doctor can add them to any template). Default templates were not
  changed to keep SMS short (each SMS part costs money).
- New env `PUBLIC_SITE_URL` (needed for `{{bookingLink}}`; documented in .env.example).

### Feature 3 — Google Calendar two-way sync
- Existing state: the app already created/updated/deleted events for confirmed bookings and used Google
  "freeBusy" when offering slots, but the doctor's own events never appeared in the app calendar.
- Kept the existing **service account** auth (the doctor shares his calendar with the service account e-mail;
  no OAuth consent screen, nothing expires). Setup in SETUP-KEYS.md.
- Google → app: every 2 minutes (in the built-in scheduler) the app reads the doctor's events from 7 days
  back to max(90 days, booking horizon) ahead and **mirrors** them into `googleEvents` (replaced as a whole,
  so edits and deletions in Google show up). Busy events are drawn on the calendar and block those times
  for online booking (even if Google is briefly unreachable); events marked "free" in Google (incl. all-day
  events by default) are shown as notes only. A "Sync with Google" button and a status chip are in the calendar.
  Event titles are never sent to the public site.
- App → Google: as before, confirmed bookings (including the doctor's own, which are confirmed by default)
  get an event; moved/edited bookings update it; cancelled ones delete it. Pending requests are NOT put
  into Google (they are not yet accepted) — decision.
- No duplicates / no loops: each booking event now has a fixed id derived from the booking id plus a private
  property `edgarBookingId`. A retried "create" returns 409 instead of duplicating; the sync never imports
  events with that property (or with any booking's event id) back into the app.
- If Google was down when a booking was confirmed, the next sync creates the missing event (max 20 per run,
  5-minute grace so it doesn't race the normal creation).
- If the doctor deletes an app booking's event in Google: the booking is NOT cancelled (the client would get no
  message); the app just remembers it (`googleEventRemovedAt`) and does not re-create it. If he moves it in
  Google, the booking keeps its app time — booking times are changed in the app so the client is notified.
- Push notifications (Google "watch" webhooks) were not used: they need a public HTTPS URL and channel
  renewal; 2-minute polling is simpler and well within Google's free quota.
- Not testable here without the owner's keys: verified with a fake Google provider (unit tests) and a
  seeded event (browser test).

### Feature 4 — Incoming SMS auto-reply
- Text (editable in Messages → Templates, new type "SMS auto-reply"): «Կարող եք գրանցվել այս հղումով՝ {{bookingLink}}».
  Always sent in Armenian, as the owner asked (RU/EN versions exist only for the template editor).
- Interpretation of "replies to any SMS from the app": the sender must be a number the app has actually sent an
  SMS to. The SMS gateway is the doctor's own phone, so it also receives private SMS, bank codes and adverts —
  those never get an auto-reply.
- Replies "1"/"2" to reminders, the decline reason, and STOP already get their own answers, so they do NOT get the
  link as well. Every other text gets the link (and is still forwarded to the doctor's bot as before).
- At most once per number per 24 h. The 24-hour mark is reserved inside the data write, so two SMS arriving
  together, or an auto-responder on the client's side, cannot produce a loop.
- Sent immediately even in quiet hours (it answers what the client just wrote, like the other replies).
- Without `PUBLIC_SITE_URL` there is no link, so nothing is sent (logged).

### Feature 5 — Group messages
- Clients page: any filter/segment (sleeping, lost, VIP...) → new "Select all found (N)" (all pages, not only the
  visible page) or tick clients → "Send message" → text (+ SMS length counter, `{{clientName}}` works) → Send
  (confirmation) → result table per client.
- Decision (privacy rules already in the app): the doctor picks the kind of message. "Offer or news" goes only to
  clients who agreed to offers and are not blacklisted (same rule as birthday greetings); others are listed as
  "skipped: no consent". "Important information" (e.g. clinic closed) goes to everyone. Default = offer.
- Channel: the client's chosen one. Fallback to SMS when: Telegram bot never opened / blocked, WhatsApp 24-hour
  window closed (changed globally: such messages now go to SMS immediately instead of waiting for Meta's failure
  webhook, since Meta always refuses free text outside the window), the channel failed for good, or the
  channel isn't connected while real SMS is.
- Results: Sent / Sent by SMS (channel unavailable, with reason) / Queued (quiet hours → time shown, or auto-send
  off) / Failed, will retry / Failed / Skipped (no consent, invalid phone, archived).
- Sent in chunks of 25 per request with a progress counter, so large groups don't time out.
- In demo mode (no provider keys) "Sent" means "written to the log", as everywhere else in the app.

### Feature 6 — Doctor creates a booking
- Procedure picker: search field (searches the Armenian, Russian and English names, also typed in another
  script, e.g. "konsultacia" finds «Консультация…»), category chips (only categories that have procedures),
  the chosen procedures stay visible as removable chips above the list even when filtered out.
- Status is "Confirmed" by default (both in the form and in the API default); "Pending confirmation" can be
  chosen in the same select. A confirmed doctor booking goes to Google Calendar and sends the confirmation as before.

### Feature 7 — Clients page (owner's note was short; interpretation)
- Tabs at the top: All | Booked online | Added by the doctor | Archive, each with a count. "Online" = the client card
  was created by a booking on the site (`source = booking`); everything else (added by hand, created by a booking
  the doctor made, imported from Excel) = "added by the doctor". The origin is never changed later. Each row also
  shows a small "Online / Doctor" badge.
- "Remove" = **soft delete (archive)**, after a confirmation. Archived clients: hidden from the lists, rating,
  dashboard, booking search and portfolio picker; get no offers, birthday greetings or group messages. Their
  bookings/history stay untouched. Restorable from the Archive tab (or the banner in the client card). A new booking
  by that phone brings the client back automatically.
- "Remove all inactive": archives (not deletes) every client with no visit for longer than the "lost" threshold in
  Settings (default 180 days), or who never came and whose card is older than that — but never one with an upcoming
  booking. The confirmation shows the count first.
- Blacklist: bulk "Add to blacklist" (with confirmation) / "Remove from blacklist" (when all selected already are).
  Same flag as the client card's blacklist setting (manual "on"/"off").
- Permanent deletion is only offered in the Archive tab ("Delete forever"). The existing "Delete all clients" tool
  (typed confirmation) was kept unchanged, as it was an existing feature.

## Session 2 — 2026-10-26

### Feature 8 — Calendar: private notes, day off / other hours
- Two new buttons in the calendar header act on the selected day: «Անձնական նշում» and «Օրվա ժամերը».
- **Private notes** (`calendarNotes`): for the whole day or a time range, with add, edit (click the note) and delete
  (with a confirmation). Shown only in the admin calendar (amber chips; the month view shows the count). They never
  block booking time and are never sent to the public site or in messages. The audit log records note changes
  without their text.
- **Day off / other hours for one date** (`dayOverrides`): a day off, or other start/end times and breaks for that
  date only. The weekly schedule (Schedule page) is not changed, and the modal shows it for reference. "Back to the
  weekly schedule" removes the change. The online booking form, free slots and the calendar all use the date's own
  hours. The public site gets the hours but never the private reason. Past dates are refused.
- **Bookings in the affected time**: on Save, nothing is saved while some active bookings (pending / confirmed /
  waiting for another time) no longer fit (outside the new hours, inside a new break, or the whole day off). They are
  listed (time, name, phone, procedures, channel) for confirmation. "Back" leaves everything unchanged. Visits on today
  that have already started are left alone. The check and the save happen in one write, so a booking made at that
  moment is shown for confirmation too.
- Decision: after confirmation, the affected bookings are **cancelled** (by the doctor, marked `scheduleChangeAt`).
  Leaving them active would keep sending "will you come?" reminders for a time the clinic is closed, and the client's
  new booking would duplicate the old one. The Google Calendar events are removed as for any cancellation.
- Each client gets a new message, «Այցը պետք է տեղափոխել» (editable in Messages → Templates, in hy/ru/en). It goes
  through the client's channel, with SMS as fallback like the group messages, and contains the booking link
  (`PUBLIC_SITE_URL`) and the clinic phone. The usual "booking cancelled" text is not sent on top of it. Quiet hours
  are respected (the message waits until morning). A per-client result table is shown.
- Decision: a "Send message to clients" checkbox (on by default) lets the doctor skip the messages, for example if
  he prefers to phone the clients himself.
- Tests: 9 unit tests (`src/lib/calendar/dayPlan.test.ts`) and 2 browser tests (`e2e/calendar-day-plan.spec.ts`,
  Armenian UI, one at phone width).
- Fixed an existing order-dependent browser test (clients "remove all inactive" expected exactly 1 inactive client).
  Earlier tests cancel or mark as no-show the visits of seeded clients, so the real count is 3 when the whole suite
  runs. It now checks that a count is shown.

## Session 3 — 2026-10-27 (quality checks)

Session 2 had started the reviews and applied part of the fixes, but its review reports were lost when the session hit
its limit. Those fixes were verified and committed (2e96d3f), then all four reviews were run again.

### Security
- **A booking on the site with a phone the clinic already knows** used to overwrite that client's card (name, comment,
  channel, offers consent) and returned the client's Telegram link on the page. Anyone knowing a phone number could
  then connect their own Telegram and receive that client's reminders. Now, for a known phone: the card keeps its name
  and comment (the booking itself keeps what was typed, so the doctor sees it); the channel is not switched to Telegram
  until the client opens the bot; the Telegram link is **sent to that phone by SMS** (the page says so); offers can be
  withdrawn on the form, but a "yes" does not override an earlier decision of the client (a client who never decided can
  still say yes). New phones work as before.
- The public demo password `demo-edgar` is refused once Telegram, WhatsApp, Google Calendar or a real SMS provider is
  configured (or `DEMO_MODE=false`), even if it was typed into `ADMIN_PASSWORD`. `.env.example` no longer contains it.
- Booking form abuse: at most 3 requests per phone a day (besides 10 per address per 10 minutes). Decision: a site-wide
  limit does NOT refuse bookings (a flood must not close online booking for real clients); above 30 requests an hour only
  the automatic "request received" SMS is skipped, so the form cannot be used to send SMS to other people's numbers.
  The doctor's confirmation still sends the normal message.
- Admin login: besides 5 failures per address, at most 30 failures in 15 minutes from all addresses together (protects
  against faked addresses on hosting where `X-Forwarded-For` is not set by a trusted proxy). Decision: while that cap is
  reached nobody can sign in for up to 15 minutes; an already signed-in doctor is not affected.
- Login and logout refuse requests made from another site. A second "STOP" gets no second confirmation SMS (prevents
  loops with auto-responders). Messages forwarded to the doctor's bot: at most 20 per sender an hour. Name/procedure
  fields of the booking form have length limits.

### Fixes from the code review
- "Sync with Google" and the 2-minute sync no longer run at the same time (could unlink a booking from its Google event);
  Google requests time out after 15 s, and the sync runs after reminders and messages in each scheduler minute.
- Portfolio: while a bulk upload runs, other edits are locked (a change made meanwhile was undone by the final save).
- Day off / other hours: when `PUBLIC_SITE_URL` is not set, the result tells the doctor that the messages have no booking link.
- "Remove all inactive" goes by visit dates only; a client marked "lost" by hand but who came last week is not archived.
- SMS auto-reply: if queueing the reply fails, the 24-hour mark is removed so the next SMS is answered.

### Fixes from the browser review and the text review
- Telegram is offered on the booking form only when the clients' bot is configured (`TELEGRAM_CLIENT_BOT_USERNAME`);
  before, a client could choose it and never get a link.
- Phone width: result tables in group messages and day hours no longer need sideways scrolling; modal titles; the
  procedure list in the doctor's booking form is no longer squeezed into a small box.
- Texts: Armenian wording («սև ցուցակում», «Բժիշկ» / «Կայք», «Հաստատել և չեղարկել գրանցումները», one word «գրանցում»
  in the day-hours dialog), Armenian «․» instead of «.» in older strings, English plurals, Russian wording. The
  "booking cancelled, hours changed" SMS was shortened from 3 to 2 SMS parts.
- Not changed (suggestions only): «սինքրոնացնել» vs «համաժամեցնել», «նկար» vs «լուսանկար», «պրոցեդուրա» vs «ծառայություն» —
  existing UI words, changing them is the owner's taste.

### Deploy
- `server.js` added: the startup file for cPanel "Setup Node.js App" / Passenger (tested locally). `/api/health` wakes
  the app and its scheduler; a cron job calls it every 5 minutes on shared hosting.
- name.am's site refuses automated access, so its plans could not be checked online; DEPLOY.md and OWNER-TODO.md list
  the 4 questions to ask their support before buying shared hosting, and recommend a small VPS.

## Session 4 — 2026-10-27 (review round 2)

### Security
- **Telegram link only by SMS, for every phone.** Round 1 still showed the link on the page in two cases: a known card that was
  already set to Telegram (request sent without a channel), and a phone the clinic did not know yet (someone could book
  with another person's number first and connect their own Telegram). The link now always goes by SMS to the typed phone,
  and the page always says «if Telegram is not connected yet, the link will come by SMS». The answer is the same for every
  phone, so the booking form no longer tells anyone whether a number belongs to a patient. Decision: this costs one extra SMS
  per Telegram booking and Telegram for clients now needs SMS set up (written in SETUP-KEYS.md). It is the only way to prove
  that the person who connects owns the phone.
- The Telegram-link SMS counts against the same site-wide cap as the «request received» SMS.
- The per-phone limit (3 a day) counts only bookings that were created, so a client whose chosen time was just taken is
  not locked out. Not changed: someone can still make 3 real requests with another person's phone; the doctor sees and
  declines them, and can still book that client himself.
- A production build (`npm start`, `server.js`) is never in demo mode unless `DEMO_MODE=true`. Before, a server started
  before its `.env.local` was filled in opened the admin with the published demo password.
- A booking on the site with a known phone no longer changes the card's language. Decision: the channel can still be
  switched to SMS / WhatsApp / Viber from the form, because those reach the phone's owner anyway.

### Code review
- Google sync: if a booking was moved or cancelled while its missing event was being created, the new event is deleted
  again (before, it stayed in Google at the old time).
- «Sync with Google» while the 2-minute sync is running now waits for that sync and shows its result (before: «ok, 0 events»).

### Texts
- Armenian «․» in two abbreviations, «ավտոմատ» instead of «ինքնաբերաբար», «օրացույցով կիսվել» in OWNER-TODO.md, English
  «No consent to offers». Unused texts for the old on-page Telegram link removed.

### Review round 3 (on the round-2 fixes)
- Google sync: a booking moved while its missing event was being created now gets that event moved to the new time.
  (Deleting it, as in round 2, would have lost the event for good: Google keeps a deleted fixed id and refuses to create it again.)
  A booking cancelled meanwhile still gets the event deleted.
- `ADMIN_PASSWORD=demo-edgar` typed by hand is refused on a production build unless `DEMO_MODE=true`.
- Texts: ru «придёт по SMS», en «we'll send you a link to connect it by SMS», a comma in OWNER-TODO.md.

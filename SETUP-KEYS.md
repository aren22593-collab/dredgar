# Keys and accounts: what to set up and where

All keys go into `.env.local` on the server (copy `.env.example`). Never commit it.
**Every key is optional.** Without a key the matching feature works in demo mode or is switched off,
and the rest of the app keeps working:

| Missing | What happens |
|---|---|
| `ADMIN_PASSWORD` | Demo mode: admin password `demo-edgar`, nothing is sent. **Set it before going online.** |
| `PUBLIC_SITE_URL` | Messages have no booking link; the SMS auto-reply is not sent at all. |
| Google keys | The calendar shows "Google Calendar not connected"; nothing is synced. |
| SMS gateway | SMS are only written to the log (Messages page). |
| Telegram | That channel is "not connected"; messages for such clients go by SMS. |
| WhatsApp | Manual only (November 2026): "Write in WhatsApp" in the admin; automatic messages go by SMS. |
| `MESSAGES_AUTO_SEND_ENABLED` not `true` | Messages are queued and logged but not sent. |

After changing `.env.local`, restart the app.

## 1. Basic (required for real use)

```
ADMIN_PASSWORD=<long password, 16+ characters>
ADMIN_SESSION_SECRET=<node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
BACKUP_ENCRYPTION_KEY=<node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))">
PUBLIC_SITE_URL=https://your-domain.am        # no trailing slash
CLINIC_TIMEZONE=Asia/Yerevan
STORAGE_DIR=/home/<user>/edgar-storage         # outside the code folder
MESSAGES_AUTO_SEND_ENABLED=true                # when the channels below are ready
```
Keep `BACKUP_ENCRYPTION_KEY` in a password manager as well. Without it the backups cannot be read.

## 2. Google Calendar (two-way sync)

This uses a **service account**: there is no OAuth consent screen, and nothing expires.
1. https://console.cloud.google.com → create a project, for example "dr-edgar".
2. APIs & Services → Library → enable **Google Calendar API**.
3. IAM & Admin → Service accounts → Create. Then Keys → Add key → JSON. Download the file.
4. In Google Calendar (the doctor's account) → Settings → the calendar → *Share with specific people* → add the
   service account e-mail (`...@...iam.gserviceaccount.com`) with **"Make changes to events"**.
5. Same page → *Integrate calendar* → copy the **Calendar ID** (for the main calendar it is the doctor's Gmail address).
6. `.env.local`:
   ```
   GOOGLE_CALENDAR_ENABLED=true
   GOOGLE_CALENDAR_ID=<calendar id>
   GOOGLE_CLIENT_EMAIL=<client_email from the JSON>
   GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"   # private_key from the JSON, \n kept
   ```
7. Restart. In the admin calendar the chip should say "synced at …". "Sync with Google" syncs at once.
   Otherwise the app checks Google every 2 minutes. No webhook is needed.

## 3. SMS (the doctor's Android phone as the gateway) and the SMS auto-reply

Step by step (in Russian): `docs/setup-messaging.ru.md`, section 1.
```
SMS_PROVIDER=smsgate
SMSGATE_USERNAME=...           # from the "SMS Gateway for Android" app, Cloud Server
SMSGATE_PASSWORD=...
SMSGATE_WEBHOOK_SIGNING_KEY=... # the same key as in the app's webhook settings
SMS_SENDER_PHONE=+374...
```
Webhooks, needed for incoming SMS (replies "1"/"2", STOP, and the auto-reply with the booking link):
`https://your-domain.am/api/sms/webhook` for the events `sms:received` and `sms:failed`.

## 4. Telegram

* The doctor's bot (new requests, morning summary): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`.
  Webhook: `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://your-domain.am/api/telegram/webhook&secret_token=<SECRET>`
* The clients' bot (reminders with buttons): `TELEGRAM_CLIENT_BOT_TOKEN`, `TELEGRAM_CLIENT_BOT_USERNAME`,
  `TELEGRAM_CLIENT_WEBHOOK_SECRET`. Webhook: `.../api/telegram/client-webhook`.
* Bots are created in @BotFather. Details are in `docs/setup-messaging.ru.md`, section 2.
* A client who chooses Telegram on the site gets the link to the bot **by SMS** to the phone they typed (never on
  the page, so nobody can connect someone else's number). Telegram for clients therefore needs SMS set up (section 3).
  A client gets Telegram messages only after opening the bot from that link. Until then, messages for that client
  go by SMS automatically.

## 5. WhatsApp Cloud API (Meta) — not used

**Decision of November 2026: WhatsApp is not connected.** No Cloud API, no intermediary, no new number.
Automatic messages go only by SMS and Telegram; the doctor writes WhatsApp messages himself with the
"Write in WhatsApp" button (client card, booking card). Clients who chose WhatsApp get automatic messages
by SMS. Keep `WHATSAPP_AUTO_ENABLED=false` (or unset). The rest of this section applies only if this
decision is changed: set `WHATSAPP_AUTO_ENABLED=true` together with the keys below.


`docs/setup-messaging.ru.md`, section 3. Variables: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, approved template names `WHATSAPP_TEMPLATE_*`.
Webhook: `https://your-domain.am/api/whatsapp/webhook`.
Free text (group messages, "visit must be moved") is allowed only within 24 hours after the client's last
WhatsApp message. Outside that window the app sends SMS instead.

## 6. Check

* `https://your-domain.am/api/health` → `{"ok":true}`.
* Admin → Messages: the channel status shows each channel as connected / not connected.
* Book a test visit with your own phone and confirm it. You should get the confirmation, and the event should
  appear in Google Calendar.

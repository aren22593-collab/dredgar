# Deploying Dr. Edgar booking

The stack is Next.js 16 (Node.js ≥ 20.9, 22 LTS recommended). There is no database: data is one JSON file plus
uploaded photos. The app must run as **one long-running Node.js process**. Inside it, a scheduler runs every minute
for reminders, birthdays, the morning summary, sending queued messages, Google sync every 2 minutes and the daily
backup. Telegram, WhatsApp and the SMS gateway talk to the app through **webhooks** (no long polling), so they only
need a public HTTPS address.

## 0. Can it run on name.am shared hosting (cPanel, 20 GB)?

**Only partly, and with risks. A small VPS is recommended.** I could not confirm online which Node.js features
name.am's shared plans include (their site refused automated access), so ask name.am support these 4 questions
before you buy:

1. Is **"Setup Node.js App"** (CloudLinux Node.js Selector / Passenger) available on the plan, with Node **20 or 22**?
2. Is **SSH access** included (needed to run `npm ci` and to restart)?
3. What are the **RAM / process limits** (at least 1 GB is needed; the build itself needs ~2 GB, so build on your PC)?
4. Can **cron jobs** run every 5 minutes?

If any answer is "no", shared hosting will not work. Use the VPS (section 2).

Known limits even when the answers are "yes":
* Passenger **stops an idle app** after a few minutes. A stopped app sends no reminders and no queued messages.
  To prevent that, add a cron job (section 1, step 7) that opens `/api/health` every 5 minutes. This keeps the
  process alive and restarts the scheduler.
* Passenger may start **more than one copy** of the app under load. Two copies writing the same data file can lose
  changes. Ask support to set the app's maximum to **1 instance** (`PassengerMaxPoolSize 1`, or "max instances").
* `sharp` (image compression) needs a Linux build. Run `npm ci` **on the server**, not by copying `node_modules`.

## 1. name.am shared hosting (cPanel), if the 4 answers are "yes"

1. Buy the `.am` domain and the hosting. In cPanel → **SSL/TLS Status**, run **AutoSSL** (free Let's Encrypt) for the
   domain. Then enable "Force HTTPS Redirect" in **Domains**.
2. On your PC: `npm ci && npm run build`. Make a zip of the project **without** `node_modules`, `storage`, `.env.local`
   and `test-results`, but **with** the `.next` folder.
3. cPanel → File Manager: upload the zip to `/home/<user>/edgar` (outside `public_html`) and extract it.
4. cPanel → **Setup Node.js App** → Create:
   * Node.js version 22 (or 20), Application mode **Production**
   * Application root `edgar`, Application URL: your domain
   * Application startup file: `server.js` (it is in the project; it serves the built app on the port the panel gives).
   * Environment variables: everything from section 4 (or put them into `/home/<user>/edgar/.env.local`).
5. SSH: `cd ~/edgar && source <the "virtual environment" command the panel shows> && npm ci --omit=dev`.
   Then press **Restart** in the panel.
6. Create the data folder: `mkdir -p ~/edgar-storage` and set `STORAGE_DIR=/home/<user>/edgar-storage`.
   Move your existing data there: copy `storage/app-data.json` (and `storage/client-photos/` if present) from the
   current computer.
7. cPanel → **Cron Jobs** → every 5 minutes:
   `curl -fsS https://your-domain.am/api/health > /dev/null`
8. Set the webhooks (section 5) and check `https://your-domain.am/api/health`.

Updating: build on the PC, upload the new `.next` (and changed source files), run `npm ci --omit=dev` if
`package.json` changed, then press Restart.

## 2. Recommended: a cheap VPS (Ubuntu 24.04, 1–2 GB RAM)

Any provider works (Hetzner, DigitalOcean, or a name.am VPS later).
```bash
# as root
apt update && apt install -y nginx certbot python3-certbot-nginx git
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs
adduser --disabled-password edgar
mkdir -p /var/lib/edgar/storage && chown -R edgar /var/lib/edgar
# as edgar
git clone <repo> ~/app   # or upload the project
cd ~/app && npm ci && npm run build
cp .env.example .env.local && nano .env.local   # section 4; STORAGE_DIR=/var/lib/edgar/storage
```
systemd service `/etc/systemd/system/edgar.service`:
```ini
[Unit]
Description=Dr. Edgar booking
After=network.target

[Service]
User=edgar
WorkingDirectory=/home/edgar/app
ExecStart=/usr/bin/npm start -- -p 3000
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```
`systemctl enable --now edgar`

nginx `/etc/nginx/sites-available/edgar` (then `ln -s` it to `sites-enabled`, and run `nginx -t && systemctl reload nginx`):
```nginx
server {
  server_name your-domain.am www.your-domain.am;
  client_max_body_size 20m;            # photo uploads
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;   # the app uses the last entry for rate limits
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
HTTPS: `certbot --nginx -d your-domain.am -d www.your-domain.am` (renews automatically).
Firewall: `ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw enable`.
Update: `git pull && npm ci && npm run build && systemctl restart edgar`.

## 3. Domain (name.am)

In the domain's DNS: an `A` record for `@` and for `www` pointing to the hosting / VPS IP address. (With name.am
hosting this is done for you.)

## 4. Environment variables

See `.env.example` (each one is explained there) and `SETUP-KEYS.md` (how to get every key). Minimum for going live:
`ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `BACKUP_ENCRYPTION_KEY`, `PUBLIC_SITE_URL`, `STORAGE_DIR`,
`CLINIC_TIMEZONE=Asia/Yerevan`. Then add channels as you connect them: `SMS_PROVIDER` + `SMSGATE_*`,
`TELEGRAM_*`, `WHATSAPP_*`, `GOOGLE_*`, and finally `MESSAGES_AUTO_SEND_ENABLED=true`.
Keep `SCHEDULER_ENABLED=true` (the default). `PORT` (default 3000) is the port `server.js` listens on; cPanel/Passenger
sets it itself. `SMS_AUTO_SEND_ENABLED` is an old name for `MESSAGES_AUTO_SEND_ENABLED` and still works.

## 5. Webhooks (after HTTPS works)

| Service | URL | Secret |
|---|---|---|
| SMS gateway (sms-gate.app) | `https://your-domain.am/api/sms/webhook`, events `sms:received`, `sms:failed` | `SMSGATE_WEBHOOK_SIGNING_KEY` |
| Telegram, doctor's bot | `https://your-domain.am/api/telegram/webhook` | `TELEGRAM_WEBHOOK_SECRET` (`secret_token`) |
| Telegram, clients' bot | `https://your-domain.am/api/telegram/client-webhook` | `TELEGRAM_CLIENT_WEBHOOK_SECRET` |
| WhatsApp (Meta) | `https://your-domain.am/api/whatsapp/webhook` | `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` |
| Google Calendar | none: the app polls every 2 minutes | service account (SETUP-KEYS.md §2) |

The exact commands are in `docs/setup-messaging.ru.md`.

## 6. Backups

* The app makes an **encrypted daily copy** of the data file in `STORAGE_DIR/backups` and keeps 30 days
  (`BACKUP_KEEP_DAYS`).
* That copy is on the same server, so **also copy it off the server** once a day:
  * VPS: `rclone` or `scp` from cron to another computer or cloud storage;
  * cPanel: **Backup** → download a full backup weekly, or a cron job sending `~/edgar-storage/backups` to cloud
    storage.
* Photos are not inside the data file: back up `STORAGE_DIR/client-photos` and `public/uploads/portfolio` too
  (deleted portfolio photos are kept in `STORAGE_DIR/portfolio-deleted`).
* Restore: stop the app, decrypt with `npx tsx scripts/decrypt-backup.ts <file>.json.enc`, put it in place as
  `STORAGE_DIR/app-data.json`, then start the app.

## 7. After deploying: check list

- [ ] `https://your-domain.am` opens over HTTPS; `/api/health` → `{"ok":true}`
- [ ] Admin login works with the new password (`demo-edgar` must NOT work)
- [ ] A test booking from your phone; confirm it in the admin; the message arrives
- [ ] Google Calendar chip says "synced"
- [ ] The next morning: the morning summary arrived in Telegram, and a backup file for today exists

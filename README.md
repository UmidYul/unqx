# Express Migration Preview

Express-only implementation of UNQX without Next.js and without frontend build tools.

## Stack

- Express + EJS (SSR HTML)
- PostgreSQL + JS migrations
- express-session + connect-pg-simple
- Vanilla HTML/CSS/JS + local vendor bundles (SortableJS, CropperJS, Chart.js, qrcode)

## Run

```bash
npm install
npm run migrate
npm run dev
```

`npm install` runs `postinstall` and generates Prisma Client automatically.

On a host that installs dependencies under `nodevenv/<app>/<version>/lib`, npm can run the hook there with only a copy of `package.json`. The hook skips the app build in this directory. With the virtual environment activated, run these commands from the application directory containing `scripts/` and `prisma/`.

```bash
npm install && node scripts/prisma-generate.cjs && node scripts/migrate.js
```

Restart the application after `[migrate] done`. The vendor files and generated CSS are checked in. Run `npm run build:app` with development dependencies installed to regenerate them after frontend changes.

Production:

```bash
npm run start
```



Default URL: `http://127.0.0.1:3100`

## Profile counters and list privacy

Run `npm run prisma:generate` and `npm run migrate` before restarting the app. Migration 159 adds independent privacy flags and zero-default adjustments to the follower, following and post like counts.

Admins can set or clear each adjustment under **Пользователи → Лайки и подписки**. Only real activity creates list entries, affects feed membership and triggers notifications. Users can hide either list under **Сообщество** or **Доступ к визитке**. Counts stay visible, and the owner retains access.

## UNQ checkout and promo codes

Run `npm run prisma:generate` and `npm run migrate` before restarting the server. Migration 157 adds optional promo targets. Existing codes apply to all numbers. Migration 158 registers **1win** with an empty account list.

In **Промокоды**, choose **Бесплатно (100%)**, enter a code and set **Серии и номера UNQ** to `LNZ` to cover the available numbers from LNZ000 through LNZ999. Separate multiple series or exact numbers with commas. A blank field covers all numbers. Date, budget, per-account and first-purchase rules still apply. Set the status to **Активен** to enable the code.

A free reservation stays in **Заявки** until approval or expiry. Use **Подтвердить выдачу** to activate it. Closing the checkout dialog keeps the reservation. New number purchases leave the account subscription unchanged.

## Card mentions

Run `npm run migrate` before starting the updated server. Migration 156 adds one optional mention per card.

In **Моя визитка → Профиль → Упомянуть аккаунт**, choose an open card, enter a caption of up to 24 characters and save. Use an exact UNQ when an account has opted out of name search. The mention follows the account when its avatar or primary UNQ changes. A private, paused or blocked target is hidden from visitors. Use **Убрать** and save to remove the mention.

## Restricting a card theme

Run `npm run migrate` before starting the updated server. Migration 154 registers **Звёздный разряд**. Migration 155 enables account restrictions and starts that theme with an empty list.

Under **Темы**, open **Доступ** or **Только по списку**. Enable **Только по списку**, search for the exact login or UNQ, add the accounts and save. Grants follow the account ID. Public visitors can still see the theme on a published card. Premium and seasonal eligibility still apply.

If a change would remove an existing selection, the dialog shows the affected count and asks for confirmation. Regular cards return to the base theme and lose the custom color. Seasonal cards return to their underlying theme. Switching off the restriction keeps the list for later use.

## Removing retired card themes

Express reads `unqx_deleted_themes` at startup and rebuilds its in-memory assets after an admin deletion. Serve theme CSS, JS and images through Express for this filtering to work. Pausing a theme leaves its assets intact. If you run several instances, restart the others after a deletion to refresh their bundles.

To remove the same built-ins from a source checkout, connect it to the database containing the deletions. The command reads only the retired keys. It leaves historical migrations, database enum values, Git history and backups intact.

```bash
npm run themes:prune -- --list
npm run themes:prune
npm run themes:prune -- --apply
```

Only the last command writes files. Review the changes and update any tests specific to retired themes before publishing. Keep the retired keys in the database so old clients cannot select them again.

## P2P number market

Checkout opens `@unqx_uz` by default. Set `P2P_TELEGRAM_USERNAME` to change the official buyer support
account. On an up-to-date site the app applies the P2P migrations at startup using the shared migration lock.
On a fresh database or with a runtime role that cannot run migrations, use `npm run migrate` as usual.
The market opens once the tables are ready.

The payout key is derived for P2P from a configured server session secret of at least 32 bytes. A
dedicated 64-character hex `P2P_PAYOUT_KEY` takes precedence and can be generated with
`openssl rand -hex 32`. Keep the original encryption secret available until pending payouts and
listings encrypted with it are settled or closed.

Operators process deals at `/admin/p2p`. Mark a deal as under review before sending payment instructions
in Telegram. Verify the received UZS total and record the payment reference to transfer the number.
Open the seller's payout card in the operator panel and record the payout reference after sending the
listed price. The application clears the encrypted card after payout or delisting.
Buyers and sellers can cancel a reservation before payment instructions are issued. For a deal under
review, confirm the cancellation request only after checking the payment. The public sales history
shows the sold code, the agreed listing price, and the transfer date when it was recorded.

## DB Backup (Google Drive/GCS + Telegram)

Run manual backup:

```bash
npm run backup:db
```

What it does:

- Creates PostgreSQL dump via `pg_dump` (custom format).
- Upload target is selected automatically:
  - `BACKUP_RCLONE_REMOTE` -> Google Drive via `rclone`
  - otherwise `BACKUP_GCS_BUCKET` -> Google Cloud Storage
- Deletes local temp file after upload.
- Applies retention by count (`BACKUP_KEEP_FILES`).
- Sends Telegram status on success/failure.
- Optionally sends the dump file to Telegram (`sendDocument`) if size fits the limit.

Google Drive (simple free option):

1. Install `rclone`.
2. Run `rclone config` and create remote (for example `gdrive`).
3. Set env:

```env
BACKUP_RCLONE_REMOTE="gdrive:unqx-backups"
BACKUP_RCLONE_BIN="rclone"
BACKUP_KEEP_FILES=14
BACKUP_NOTIFY_TELEGRAM=true
BACKUP_TELEGRAM_CHAT_ID="-1001234567890"
BACKUP_TELEGRAM_SEND_FILE=true
BACKUP_TELEGRAM_MAX_FILE_MB=45
BACKUP_STATUS_URL="https://your-domain.com/admin/dashboard"
```

Google Cloud Storage (alternative):

1. Create GCS bucket.
2. Provide credentials via default auth OR service account key.
3. Set env:

```env
BACKUP_GCS_BUCKET="unqx-backups"
BACKUP_GCS_PREFIX="db"
BACKUP_GCS_PROJECT_ID="your-gcp-project-id"
BACKUP_GCS_KEY_FILE="/abs/path/to/service-account.json"
# or BACKUP_GCS_KEY_JSON_BASE64="base64(json-key)"
BACKUP_KEEP_FILES=14
BACKUP_NOTIFY_TELEGRAM=true
BACKUP_TELEGRAM_CHAT_ID="-1001234567890"
BACKUP_TELEGRAM_SEND_FILE=true
BACKUP_TELEGRAM_MAX_FILE_MB=45
BACKUP_STATUS_URL="https://your-domain.com/admin/dashboard"
```

Scheduling examples:

- `cron` (daily at 03:20):

```cron
20 3 * * * cd /path/to/unqx && /usr/bin/npm run backup:db >> /var/log/unqx-backup.log 2>&1
```

- `systemd timer`: call the same `npm run backup:db` command.

## Environment

Env is read from:

1. `.env` in project root (if exists)
2. root `.env` (fallback)

Required:

```env
DATABASE_URL="postgresql://..."
ADMIN_LOGIN="admin"
ADMIN_PASSWORD_HASH="$2b$10$..."
```

Optional compatibility/fallback:

```env
DIRECT_URL="postgresql://..."
NEXTAUTH_URL="http://localhost:3100"
NEXT_PUBLIC_APP_URL="http://localhost:3100"
NEXTAUTH_SECRET="change-me"
SESSION_SECRET="change-me-better"
TIMEZONE="Asia/Tashkent"
# Temporary Lucky daily-spin bypass for selected users
# Comma-separated identifiers: userId/email/login/username
UNQX_LUCKY_SPIN_BYPASS_USERS=""
PORT=3100
TRUST_PROXY=1
SESSION_COOKIE_SECURE="auto"
SESSION_MAX_AGE_MINUTES=120
SESSION_ROLLING=true
TELEGRAM_BOT_TOKEN="123456:replace_me"
TELEGRAM_CHAT_ID="-1001234567890"
TELEGRAM_WEBHOOK_SECRET="replace_with_random_secret"
```

With `NODE_ENV=production` the app refuses to start unless `SESSION_SECRET` (or `NEXTAUTH_SECRET`)
is set to a private value; the placeholders from this README and `.env.example` are rejected. Keep an
existing private value unchanged: replacing it signs users out and can make saved P2P payout cards
unreadable.

Semi-automatic payments (current mode):

- `payment_provider` in `platform_settings` should be `manual_tg`.
- After migration 161, open **Админка → Заявки → Подключить Telegram** and press **Start** in the intended private bot chat. The single-use link expires in five minutes. Keep it private.
- New number and Premium orders go only to the paired operator. Until pairing, review requests in the dashboard. Pairing a new chat revokes the previous chat's access.
- Verify payment before tapping `Одобрить`. Both `Одобрить` and `Отклонить` take effect immediately.
- Bot webhook endpoint: `POST /api/telegram/webhook`.
- Order management requires `TELEGRAM_WEBHOOK_SECRET` and a matching
	`x-telegram-bot-api-secret-token` header.
- To prepare migration to gateways later, configure optional settings now:
	`payment_click_merchant_id`, `payment_payme_merchant_id`.

### Telegram notifications

Run `npm run migrate` before restarting the updated app. Keep `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, and the public HTTPS `APP_URL` configured. On startup, the app registers the webhook for private messages and payment callbacks on the same bot.

In the cabinet, open **Настройки → Безопасность → Подключить уведомления**, follow the link, and press **Start** in Telegram. The link expires after ten minutes. Users can pause delivery in the cabinet or disconnect with `/stop` in the bot.

The bot delivers visit alerts and cabinet broadcasts to connected accounts with Telegram notifications enabled. Visitors who have an active public card and enable **Показывать моё имя** are identified by their public name and card link. Other visitors appear as guests. Duplicate visits and automated previews are filtered from Telegram delivery.

Notes for hosting:

- If admin login refreshes without entering dashboard, usually the session cookie is not being set behind reverse proxy.
- Keep `SESSION_COOKIE_SECURE=auto` and set `TRUST_PROXY` according to your host (often `1` or `true`).

## Endpoints

Pages:

- `/`
- `/:slug`
- `/admin`
- `/admin/dashboard`
- `/admin/cards/new`
- `/admin/cards/:id/edit`
- `/admin/stats`
- `/admin/logs`
- `/robots.txt`
- `/sitemap.xml`

API:

- `GET/POST /api/admin/cards`
- `GET/PATCH/DELETE /api/admin/cards/:id`
- `PATCH /api/admin/cards/:id/toggle-active`
- `POST /api/admin/cards/:id/avatar`
- `DELETE /api/admin/cards/:id/avatar`
- `GET /api/admin/cards/:id/stats`
- `GET /api/admin/stats`
- `POST /api/admin/slug/next`
- `POST /api/admin/logs/cleanup`
- `POST /api/cards/:slug/view`
- `GET /api/cards/:slug/vcf`
- `GET /api/cards/search?q=AAA`
- `POST /api/cards/order-request`
- `POST /api/cards/order-request/:orderId/cancel`
- `POST /api/telegram/webhook`
- `GET /api/admin/payment-events`
- `GET /api/admin/payment-events/export.csv`
- `GET /api/admin/payment-stats?period=day|week|month|all`
- `GET /api/admin/payment-alerts`
- `GET /api/admin/conversion-funnel?period=day|week|month`
- `POST /api/admin/payment-alerts/notify`

### User Order Cancellation

Users can cancel their own orders if they are still in "new" status (not yet contacted by admin).

#### Cancel Order (`POST /api/cards/order-request/:orderId/cancel`)
Allows authenticated users to cancel their pending orders.

**Requirements:**
- User must be authenticated
- Order must belong to the user
- Order status must be "new"

**What happens:**
- Order status changed to "rejected" with note "Отменено пользователем"
- Slug is freed and becomes available again
- Payment event logged with source "user_cancel"

**Response:**
```json
{
  "ok": true,
  "message": "Заказ отменён, slug освобождён",
  "orderId": "order-uuid",
  "slug": "AAA001"
}
```

**Error cases:**
- 400: Order not in "new" status
- 403: Order belongs to different user
- 404: Order not found

### Payment Analytics & Monitoring

The system includes comprehensive payment analytics and monitoring:

#### Dashboard Statistics (`GET /api/admin/payment-stats`)
Returns aggregated payment statistics for specified period:
- Orders by status (new, contacted, paid, approved, rejected, expired)
- Payment events by status
- Revenue by provider
- Total slugs sold and active users

Query parameters:
- `period`: `day` (default), `week`, `month`, or `all`

#### Payment Alerts (`GET /api/admin/payment-alerts`)
Returns actionable alerts for admin attention:
- **Critical**: Orders marked "paid" but not "approved" > 2 hours
- **Warning**: Pending orders > 24 hours, payment event mismatches
- **Info**: Orders "contacted" > 48 hours

#### Conversion Funnel (`GET /api/admin/conversion-funnel`)
Returns order conversion metrics through the payment flow:
- new → contacted → paid → approved
- Conversion rates between stages
- Drop-off analysis (rejected, expired)

Query parameters:
- `period`: `day`, `week` (default), or `month`

#### Telegram Notifications (Automated Cron)
The system includes a standalone script for automated payment monitoring.

**Setup cron job on your server:**

1. Edit crontab:
```bash
crontab -e
```

2. Add one of these schedules:

```bash
# Every 2 hours (recommended)
0 */2 * * * cd /path/to/unqx && node scripts/check-payment-alerts.js >> logs/payment-alerts.log 2>&1

# Every hour (for high-volume)
0 * * * * cd /path/to/unqx && node scripts/check-payment-alerts.js >> logs/payment-alerts.log 2>&1

# Every 4 hours (for low-volume)
0 */4 * * * cd /path/to/unqx && node scripts/check-payment-alerts.js >> logs/payment-alerts.log 2>&1
```

**What it does:**
- Automatically checks for critical/warning payment alerts
- Sends Telegram notification only when issues found
- Includes order details (slug, amount, age)
- Logs all activity for debugging

**Manual trigger (for testing):**
```bash
# Using npm script
npm run cron:alerts

# Or directly
node scripts/check-payment-alerts.js
```

**Alternative: External service (cron-job.org):**
If your hosting doesn't support cron, use external service:
```
POST https://yourdomain.com/api/admin/payment-alerts/notify
Authorization: Bearer <admin_token>
Schedule: Every 2 hours
```

## Visual Compare (Next vs Express)

Artifacts are written to `artifacts/visual`:

- `next/<route>/<state>/<viewport>.png`
- `express/<route>/<state>/<viewport>.png`
- `diff/<route>/<state>/<viewport>.png`

### 1) Seed deterministic fixture

```bash
npm run seed:visual
```

Creates/updates visual fixture cards (`AAA001` active, `AAA002` inactive), demo cards, view logs, and sample error logs.

### 2) Run screenshot diff

Start both apps first (in separate terminals):

- Next reference (root project): `npm run dev`
- Express candidate (this project): `npm run dev`

Then run:

```bash
VISUAL_ADMIN_PASSWORD="your_admin_plain_password" npm run test:visual
```

Optional env:

- `NEXT_BASE_URL` (default `http://127.0.0.1:3000`)
- `EXPRESS_BASE_URL` (default `http://127.0.0.1:3100`)
- `VISUAL_ACTIVE_SLUG` (default `AAA001`)
- `VISUAL_UNAVAILABLE_SLUG` (default `AAA002`)
- `VISUAL_NOT_FOUND_SLUG` (default `ZZZ404`)
- `VISUAL_DIFF_THRESHOLD` (default `0.002` i.e. `0.2%`)
- `VISUAL_ERROR_500_PATH` (optional route to capture 500 page)

Combined helper:

```bash
npm run test:visual:seed
```

## Tests

```bash
npm test
```

Integration/e2e are opt-in:

```bash
INTEGRATION_RUN=1 npm test
E2E_RUN=1 npm run test:e2e
```

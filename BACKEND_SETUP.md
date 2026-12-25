# KHPLAY Top-Up — Real Backend Setup Guide (Cambodia $0 Launch Stack)

This repository includes a complete backend under `api/` (Vercel Serverless Functions) and `server/` (shared logic + local dev server).

---

## 1. Run Locally (Frontend + Real Backend)

Open two terminals:
```bash
# Terminal 1: Start the real Node API server on http://localhost:3001
npm run dev:api

# Terminal 2: Start Vite frontend (automatically proxies /api -> localhost:3001)
npm run dev
```

Check active capabilities at: `http://localhost:3001/api/health`

### Traffic protection and deployment

The local API and Vercel handlers share the limits in `server/lib/apiGuard.js`.
Each running instance counts requests by IPv4 address or IPv6 /64. Limits refill gradually.
The 10-minute caps use fixed windows beginning with the client's first request.

| Endpoint | Immediate burst | Refill per minute | 10-minute cap | Simultaneous requests per client |
| --- | ---: | ---: | ---: | ---: |
| QR creation | 4 | 6 | 20 | 2 |
| Payment check | 8 | 30 | 150 | 3 |
| Player lookup | 6 | 15 | 60 | 2 |
| Order status | 15 | 60 | — | 4 |

API clients must use JSON for POST and PATCH requests. The body limit is 16 KiB.
On HTTP 429 or 503, respect the `Retry-After` header. Never retry a purchase automatically.
Identical KHQR PAY checkout requests from one network for one account and package have a
10-second cooldown. Payment checks can share a pending result for up to eight seconds.
The receipt and order tracker pause in hidden tabs and stop refreshing after 15 minutes.
Reopen tracking to refresh again. A full order ID reveals status only. Player ID searches
and full receipts use local browser history, which is visible to anyone using that profile.

**Before public traffic**, deploy the updated code and add a [Vercel WAF rate limit](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).
Application counters reset on restart and are independent across serverless instances.
The firewall counts at the edge by region and can reject requests before a function runs.

1. Open the Vercel project and select **Firewall → Configure → New Rule**.
2. For a single rule, match **Request Path starts with** `/api/`. Exclude the exact trusted
   callback paths `/api/telegram/webhook` and `/api/payments/aba-alert` from this customer rule.
   Those endpoints require their own secrets and have separate application limits.
3. Choose **Rate Limit → Fixed Window**, keyed by **IP**, starting at **90 requests in 60 seconds**.
   Review pricing, select **Too Many Requests (429)** and choose **Save Rule → Review Changes → Publish**.
4. Monitor rejected requests, function usage, provider quota and payment completion rates.
   Adjust thresholds if many real customers share a carrier IP. A single IP limit cannot
   prevent every distributed attack. Keep Vercel's network protections enabled.

### Test KHQR PAY without Supabase

Use server-side `PAYMENT_PROVIDER=khqrpay`, `KHQRPAY_API_KEY` from the Bakong key dashboard,
`SUPPLIER_MODE=manual` and `ALLOW_DEMO_SIMULATE=false`. Restart the API after changes.
Leave `VITE_DEMO_ONLY` unset. Use `VITE_DEMO_ONLY=true` only for a separate offline demo build.

1. Open `http://localhost:5173/topup/mlbb`, enter a player and zone, and select 55 Diamonds. Read the terms and check the agreement box to enable Buy Now. Bakong KHQR is already selected.
2. Choose Buy Now. The QR is real and expires in about 10 minutes. For a no-money test, leave it unpaid and check that it stays pending.
3. For a paid test, verify the recipient and USD amount in your banking app first. Confirm the deposit in your bank independently. Check the same order in KHQR PAY before any manual delivery.

The open checkout checks every 12 seconds while visible and on return from a banking app.
Each lookup consumes provider quota. After closing the QR, use **Track Order → Check payment**
in the same browser. A signed session allows checks for five minutes after QR expiry.
After that, reconcile with the provider directly. Unpaid orders remain in the browser.

### Mark as Delivered in Telegram

For local testing, use a dedicated Telegram order bot with `TELEGRAM_BOT_TOKEN` and
`TELEGRAM_CHAT_ID`. Set `TELEGRAM_LOCAL_POLLING=true` in the ignored `.env.local` and
restart `npm run dev:api`. Keep one API process running. This listener requests callback
updates only and skips polling when Telegram already has a webhook registered.

1. When KHQR PAY confirms payment, the API saves the order in `data/orders.json`.
   New paid alerts show **Copy Game ID** and **Mark as Delivered**. For MLBB, the alert
   displays `316649525 (1111)` and the copy button puts `316649525 1111` on the clipboard.
   The copy button runs in Telegram and does not change the order.
2. Verify the deposit and manually send the items. Then tap the button in the configured
   private chat or as an administrator of the configured group.
3. Telegram removes the delivery button and shows the completion time in Cambodia.
   **Copy Game ID** remains available. The open receipt and Track Order
   refresh automatically. This action never calls a supplier.

On Vercel, the button requires shared storage. Without it, the bot sends an informational
alert only. For hosted use, configure the orders table below, disable local polling and
register the webhook with the same `TELEGRAM_WEBHOOK_SECRET` used by the API. For existing
tables, run `alter table public.topup_orders add column if not exists payment_confirmed boolean not null default false;`
before enabling this flow. Reconcile payments independently since alerts depend on a customer
payment check and can repeat across instances.

---

## 2. Cheapest Real API Comparison for Cambodia

### A. Real Account / Nickname Check (`POST /api/verify-player`)

Run both local servers from section 1. Open `/topup/mlbb`, enter your User ID and Zone ID,
and click **Check ID** or press Enter. Compare the returned nickname with your MLBB profile.
Checking an ID creates no payment or delivery order.

- The server sends the game code and player ID to [G2Bulk's public checkPlayerId endpoint](https://api.g2bulk.com/openapi.json)
  for MLBB, Magic Chess, Free Fire, PUBG Mobile, Honor of Kings and Valorant. MLBB and Magic Chess send the Zone ID
  as `server_id`. No API key or wallet is required for this lookup. A matching nickname
  does not establish whether a supplier can deliver a particular package.
- Roblox uses Roblox Users and Genshin Impact uses Enka Network. Optional overrides
  include `CUSTOM_ID_CHECKER_URL`, supported MooGold products with partner credentials,
  and `RAPIDAPI_KEY`. An applicable override takes precedence over G2Bulk.
  Provider outages fall through to the next supported checker within 10.5 seconds.
  Genshin uses G2Bulk as a backup after checking the selected server against the UID.
  Explicit account misses and rate limits stop the lookup.
- Successful results are cached in memory for five minutes per game and account.
  Invalid accounts, rate limits and service outages return separate errors and can be retried.
  Only a frontend built with `VITE_DEMO_ONLY=true` simulates nicknames.

---

### B. Real Top-Up Fulfillment (`server/lib/supplierAdapter.js`)
| Option | Setup Fee | Minimum Deposit | Best For |
| :--- | :--- | :--- | :--- |
| **Manual via Telegram Bot** (`SUPPLIER_MODE=manual`) | **$0** | **$0 upfront** | Starting with zero capital — customer pays your KHQR first, then you buy on Smile.One / Razer Gold |
| **MooGold API** (`SUPPLIER_MODE=moogold`) | **$0** | **~$10–$50** wallet | Easiest modern REST API + multi-game catalog (MLBB, FF, PUBG, Genshin, HOK, Valorant) |
| **Smile.One API** (`SUPPLIER_MODE=smileone`) | **$0** | **~$50–$100** wallet | Cheapest direct MLBB Diamonds & Weekly Diamond Pass wholesale prices |

---

### C. Real Cambodia KHQR Payment (`POST /api/khqr/create` & `POST /api/khqr/check`)

New checkout requests must include the JSON boolean `termsAccepted: true`. The server rejects
missing or invalid agreement before contacting the payment provider. The checkbox resets when
the account or package changes or the payment dialog closes. Agreement is checked per request
and is not stored as a separate consent record.
1. **Real Dynamic KHQR ($0):** Put your real Bakong ID (`yourname@abaa`, `yourname@aclb`, `yourname@wing`, or `yourname@bakong`) into `BAKONG_ACCOUNT_ID`. The official `bakong-khqr` SDK immediately generates real scannable KHQR codes for exact USD amounts.
2. **1-Click Verification (Smart — avoids 100/day polling burn):** Add your free `BAKONG_TOKEN` from `https://api-bakong.nbc.gov.kh/register`. Users click **"I Already Paid — Verify KHQR"** once instead of automatic polling. *(If hosted outside Cambodia and NBC returns `403`, point `BAKONG_API_BASE_URL` to a Cambodia-IP relay.)*
3. **$0 Unlimited Alternative (Telegram Slip Approval):** Add `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`. Customers submit their transfer reference right inside the KHQR modal → your Telegram Bot sends you **✅ Approve & Complete** / **❌ Reject** buttons. Set your webhook once after deploying to Vercel:
   ```bash
   curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" -d "url=https://<YOUR-DOMAIN>/api/telegram/webhook" -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
   ```

---

## 3. Free Supabase Table SQL (Optional, for Persistent Production Orders)

Create a free project on [supabase.com](https://supabase.com), run this SQL once, and set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`:

```sql
create table if not exists public.topup_orders (
  order_id text primary key,
  game_slug text not null,
  game_name text not null,
  package_id text not null,
  package_name_en text not null,
  package_name_km text not null,
  account_display text not null,
  player_id_raw text not null,
  verified_nickname text,
  payment_method text not null,
  promo_code text,
  discount_usd numeric default 0,
  amount_usd numeric not null,
  amount_khr integer not null,
  khqr_md5 text,
  payment_ref text,
  payment_confirmed boolean not null default false,
  supplier_ref text,
  status text not null default 'processing',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
```

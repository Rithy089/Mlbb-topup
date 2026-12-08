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

---

## 2. Cheapest Real API Comparison for Cambodia

### A. Real Account / Nickname Check (`POST /api/verify-player`)
| Game | Cheapest Provider | Cost | Already Built-In? |
| :--- | :--- | :--- | :--- |
| **Roblox** | Official Roblox Users API (`users.roblox.com`) | **$0 / Free** | Yes — works live with zero keys |
| **Genshin Impact** | Enka Network Public API (`enka.network`) | **$0 / Free** | Yes — works live with zero keys |
| **MLBB, Free Fire, PUBG, HOK** | **MooGold Validate API** *(included when using MooGold)* | **$0 extra** | Yes — set `MOOGOLD_PARTNER_ID` + `MOOGOLD_SECRET` |
| **MLBB, Free Fire, PUBG, HOK** | **RapidAPI Game ID Checker** (`game-id-checker-api`) | **Free tier** (~50–100/day) then ~$5–$10/mo | Yes — set `RAPIDAPI_KEY` |
| **MLBB, Free Fire, PUBG, HOK** | Self-hosted open-source (`aditamagf/check-ign`) | **$0** (needs occasional maintenance) | Yes — set `CUSTOM_ID_CHECKER_URL` |

*All lookups are cached for 5 minutes to protect your free daily quota.*

---

### B. Real Top-Up Fulfillment (`server/lib/supplierAdapter.js`)
| Option | Setup Fee | Minimum Deposit | Best For |
| :--- | :--- | :--- | :--- |
| **Manual via Telegram Bot** (`SUPPLIER_MODE=manual`) | **$0** | **$0 upfront** | Starting with zero capital — customer pays your KHQR first, then you buy on Smile.One / Razer Gold |
| **MooGold API** (`SUPPLIER_MODE=moogold`) | **$0** | **~$10–$50** wallet | Easiest modern REST API + multi-game catalog (MLBB, FF, PUBG, Genshin, HOK, Valorant) |
| **Smile.One API** (`SUPPLIER_MODE=smileone`) | **$0** | **~$50–$100** wallet | Cheapest direct MLBB Diamonds & Weekly Diamond Pass wholesale prices |

---

### C. Real Cambodia KHQR Payment (`POST /api/khqr/create` & `POST /api/khqr/check`)
1. **Real Dynamic KHQR ($0):** Put your real Bakong ID (`yourname@abaa`, `yourname@aclb`, `yourname@wing`, or `yourname@bakong`) into `BAKONG_ACCOUNT_ID`. The official `bakong-khqr` SDK immediately generates real scannable KHQR codes for exact USD amounts.
2. **1-Click Verification (Smart — avoids 100/day polling burn):** Add your free `BAKONG_TOKEN` from `https://api-bakong.nbc.gov.kh/register`. Users click **"I Already Paid — Verify KHQR"** once instead of automatic polling. *(If hosted outside Cambodia and NBC returns `403`, point `BAKONG_API_BASE_URL` to a Cambodia-IP relay.)*
3. **$0 Unlimited Alternative (Telegram Slip Approval):** Add `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`. Customers submit their transfer reference right inside the KHQR modal → your Telegram Bot sends you **✅ Approve & Complete** / **❌ Reject** buttons. Set your webhook once after deploying to Vercel:
   ```bash
   curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://<YOUR-DOMAIN>/api/telegram/webhook"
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
  supplier_ref text,
  status text not null default 'processing',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
```

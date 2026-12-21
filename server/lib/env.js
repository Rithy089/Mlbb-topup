import fs from "node:fs";
import path from "node:path";

let loaded = false;

/**
 * Loads `.env` and `.env.local` into `process.env` during local Node runs
 * without requiring an extra dotenv package. On Vercel/production, native
 * environment variables take precedence.
 */
export function loadLocalEnv() {
  if (loaded) return;
  loaded = true;

  const cwd = process.cwd();
  for (const filename of [".env", ".env.local"]) {
    const filePath = path.join(cwd, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  }
}

export function paymentProvider() {
  loadLocalEnv();
  return process.env.PAYMENT_PROVIDER?.trim().toLowerCase() || "bakong";
}

export function getBackendCapabilities() {
  loadLocalEnv();
  return {
    paymentProvider: paymentProvider(),
    khqrPayConfigured: Boolean(process.env.KHQRPAY_API_KEY?.trim()),
    bakongQrConfigured: Boolean(process.env.BAKONG_ACCOUNT_ID),
    bakongVerifyConfigured: Boolean(process.env.BAKONG_TOKEN),
    telegramConfigured: Boolean(
      process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
    ),
    supabaseConfigured: Boolean(
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
    supplierMode: (process.env.SUPPLIER_MODE || "manual").toLowerCase(),
    idCheckerProviders: {
      g2bulk: "public",
      roblox: "official-free",
      genshin: "enka-free",
      moogold: Boolean(process.env.MOOGOLD_PARTNER_ID && process.env.MOOGOLD_SECRET),
      rapidapi: Boolean(process.env.RAPIDAPI_KEY),
      custom: Boolean(process.env.CUSTOM_ID_CHECKER_URL),
    },
  };
}

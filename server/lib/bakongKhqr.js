import { BakongKHQR, IndividualInfo, MerchantInfo, khqrData } from "bakong-khqr";
import { loadLocalEnv } from "./env.js";

const USD_TO_KHR = 4100;

export function generateServerOrderId() {
  const year = new Date().getFullYear();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const num = Math.floor(10 + Math.random() * 89);
  return `KH-${year}-${suffix}${num}`;
}

/**
 * Generates a real, bank-scannable EMVCo KHQR string + MD5 hash using the official
 * `bakong-khqr` SDK.
 *
 * - Automatically uses `MerchantInfo` (Tag 30 — e.g. ABA Merchant App) when
 *   `BAKONG_MERCHANT_ID` is configured in `.env`.
 * - Otherwise uses `IndividualInfo` (Tag 29 — personal Bakong wallet).
 */
export function createDynamicKhqr({
  orderId,
  amountUsd,
  currency,
  ttlSeconds = 300,
}) {
  loadLocalEnv();

  const bakongAccountId = process.env.BAKONG_ACCOUNT_ID || "mikutopup_demo@bakong";
  const merchantId = (process.env.BAKONG_MERCHANT_ID || "").trim();
  const acquiringBank = (process.env.BAKONG_ACQUIRING_BANK || "ABA Bank").trim();
  const merchantName = (process.env.MERCHANT_NAME || "MIKU TOPUP STORE").slice(0, 25);
  const merchantCity = (process.env.MERCHANT_CITY || "PHNOM PENH").slice(0, 15);
  const mobileNumber = process.env.MERCHANT_PHONE || "85512345678";
  const isLiveAccount = Boolean(process.env.BAKONG_ACCOUNT_ID);

  const resolvedCurrency = (currency || process.env.KHQR_CURRENCY || "USD").toUpperCase();
  const amountKhr = Math.round(Number(amountUsd) * USD_TO_KHR);
  const useKhr = resolvedCurrency === "KHR";
  const expiresAt = Date.now() + ttlSeconds * 1000;

  const optionalData = {
    currency: useKhr ? khqrData.currency.khr : khqrData.currency.usd,
    amount: useKhr ? amountKhr : Number(Number(amountUsd).toFixed(2)),
    billNumber: orderId,
    mobileNumber,
    storeLabel: merchantName.slice(0, 20),
    terminalLabel: "WEB-TOPUP",
    purposeOfTransaction: `TopUp ${orderId}`,
    expirationTimestamp: expiresAt,
  };

  const khqr = new BakongKHQR();
  let generated;
  let qrType;

  if (merchantId) {
    const merchantInfo = new MerchantInfo(
      bakongAccountId,
      merchantName,
      merchantCity,
      merchantId,
      acquiringBank,
      optionalData
    );
    generated = khqr.generateMerchant(merchantInfo);
    qrType = "merchant";
  } else {
    const individualInfo = new IndividualInfo(
      bakongAccountId,
      merchantName,
      merchantCity,
      optionalData
    );
    generated = khqr.generateIndividual(individualInfo);
    qrType = "individual";
  }

  if (generated?.status?.code !== 0 || !generated?.data?.qr) {
    throw new Error(generated?.status?.message || "Failed to generate KHQR payload");
  }

  return {
    orderId,
    qrPayload: generated.data.qr,
    md5: generated.data.md5,
    merchantName,
    merchantCity,
    currency: useKhr ? "KHR" : "USD",
    qrType,
    amountUsd: Number(Number(amountUsd).toFixed(2)),
    amountKhr,
    expiresAt,
    ttlSeconds,
    mode: isLiveAccount ? "live-khqr" : "demo-khqr",
    canAutoVerify: Boolean(process.env.BAKONG_TOKEN),
    allowDemoSimulate:
      !isLiveAccount || String(process.env.ALLOW_DEMO_SIMULATE || "false").toLowerCase() === "true",
  };
}

/**
 * Performs a single on-demand Bakong MD5 transaction check (zero wasteful polling,
 * preserving NBC's 100 checks/day quota for individual Open API tokens).
 *
 * Set `BAKONG_API_BASE_URL` if routing through a Cambodia-IP relay/proxy.
 */
export async function checkBakongTransactionByMd5(md5) {
  loadLocalEnv();
  const token = process.env.BAKONG_TOKEN;
  if (!token) {
    return {
      configured: false,
      paid: false,
      message: "BAKONG_TOKEN is not configured on the server yet.",
    };
  }

  const baseUrl = (
    process.env.BAKONG_API_BASE_URL || "https://api-bakong.nbc.gov.kh"
  ).replace(/\/$/, "");

  const res = await fetch(`${baseUrl}/v1/check_transaction_by_md5`, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ md5 }),
  });

  if (res.status === 403) {
    return {
      configured: true,
      paid: false,
      geoBlocked: true,
      message:
        "Bakong API returned 403 (likely non-Cambodia server IP). Route BAKONG_API_BASE_URL through a Cambodia IP relay or use Telegram slip verification.",
    };
  }

  const payload = await res.json().catch(() => null);
  const paid = payload?.responseCode === 0 && Boolean(payload?.data?.hash);

  return {
    configured: true,
    paid,
    transactionRef: payload?.data?.hash || undefined,
    fromAccountId: payload?.data?.fromAccountId || undefined,
    rawMessage: payload?.responseMessage || undefined,
  };
}

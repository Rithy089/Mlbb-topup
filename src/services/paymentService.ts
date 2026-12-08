import { STORE_CONFIG, usdToKhr } from "../config/store";
import type { KhqrPaymentSession, PaymentMethodId } from "../types/topup";

export interface CreatePaymentSessionParams {
  gameSlug: string;
  gameName?: string;
  packageId: string;
  packageNameEn?: string;
  packageNameKm?: string;
  accountDisplay: string;
  playerIdRaw?: string;
  zoneId?: string;
  verifiedNickname?: string;
  promoCode?: string;
  discountUsd?: number;
  amountUsd: number;
  paymentMethod: PaymentMethodId;
}

export function generateOrderId(): string {
  const year = new Date().getFullYear();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const num = Math.floor(10 + Math.random() * 89);
  return `KH-${year}-${suffix}${num}`;
}

function buildDemoKhqrPayload(
  orderId: string,
  amountUsd: number,
  paymentMethod: PaymentMethodId
): string {
  const amt = amountUsd.toFixed(2);
  return `00020101021229360016KHPLAY.BAKONG.KH0112${paymentMethod.toUpperCase()}52045999530384054${amt.length
    .toString()
    .padStart(2, "0")}${amt}5802KH59${STORE_CONFIG.merchantName.length}${
    STORE_CONFIG.merchantName
  }6010${STORE_CONFIG.merchantCity}62180114${orderId}6304DEMO`;
}

/**
 * Calls `POST /api/khqr/create` (which uses the official `bakong-khqr` Node SDK to
 * produce a real bank-scannable EMVCo KHQR string + MD5 hash), gracefully falling
 * back to standalone demo mode if no backend server is running.
 */
export async function createKhqrPaymentSession(
  params: CreatePaymentSessionParams
): Promise<KhqrPaymentSession> {
  if (typeof fetch === "function" && typeof window !== "undefined" && window.location?.origin) {
    try {
      const res = await fetch("/api/khqr/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (res.ok) {
        const data = (await res.json()) as KhqrPaymentSession;
        if (data?.orderId && data?.qrPayload) {
          return data;
        }
      }
    } catch {
      // Static/offline fallback below
    }
  }

  const ttlSeconds = 5 * 60;
  const orderId = generateOrderId();
  const amountKhr = usdToKhr(params.amountUsd);

  return {
    orderId,
    qrPayload: buildDemoKhqrPayload(orderId, params.amountUsd, params.paymentMethod),
    merchantName: STORE_CONFIG.merchantName,
    merchantCity: STORE_CONFIG.merchantCity,
    amountUsd: params.amountUsd,
    amountKhr,
    paymentMethod: params.paymentMethod,
    expiresAt: Date.now() + ttlSeconds * 1000,
    ttlSeconds,
    mode: "demo-khqr",
    canAutoVerify: false,
  };
}

/**
 * 1-Click Bakong KHQR MD5 verification (`POST /api/khqr/check`, mode: "bakong").
 * Uses 1 API call per click instead of polling so NBC's 100 checks/day quota goes far.
 */
export async function verifyKhqrPaymentOnDemand(
  orderId: string,
  md5?: string
): Promise<{
  paid: boolean;
  configured: boolean;
  geoBlocked?: boolean;
  transactionRef?: string;
  message?: string;
}> {
  try {
    const res = await fetch("/api/khqr/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, md5, mode: "bakong" }),
    });
    if (!res.ok) {
      return { paid: false, configured: false, message: "Backend check unavailable." };
    }
    return (await res.json()) as {
      paid: boolean;
      configured: boolean;
      geoBlocked?: boolean;
      transactionRef?: string;
      message?: string;
    };
  } catch {
    return { paid: false, configured: false, message: "Offline demo mode." };
  }
}

/**
 * Submits customer's bank transfer reference to Telegram Admin for $0 manual approval.
 */
export async function submitPaymentSlipRef(
  orderId: string,
  paymentRef: string
): Promise<{ submitted: boolean; telegramNotified?: boolean }> {
  try {
    const res = await fetch("/api/khqr/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, mode: "slip", paymentRef }),
    });
    if (res.ok) {
      return (await res.json()) as { submitted: boolean; telegramNotified?: boolean };
    }
  } catch {
    // Offline fallback
  }
  return { submitted: true, telegramNotified: false };
}

/**
 * Demo payment confirmation (works both with backend and purely client-side).
 */
export async function confirmDemoPayment(orderId: string): Promise<{
  paid: boolean;
  transactionRef: string;
}> {
  if (typeof fetch === "function" && typeof window !== "undefined" && window.location?.origin) {
    try {
      const res = await fetch("/api/khqr/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, mode: "demo" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { paid?: boolean; transactionRef?: string };
        if (data.paid) {
          return {
            paid: true,
            transactionRef: data.transactionRef || `BKG-${orderId.replace(/[^A-Z0-9]/g, "")}`,
          };
        }
      }
    } catch {
      // Offline demo fallback
    }
  }

  await new Promise((resolve) => window.setTimeout(resolve, 600));
  return {
    paid: true,
    transactionRef: `BKG-${orderId.replace(/[^A-Z0-9]/g, "")}`,
  };
}

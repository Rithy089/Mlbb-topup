import { STORE_CONFIG, usdToKhr } from "../config/store";
import type { KhqrPaymentSession, PaymentMethodId, TopupOrder } from "../types/topup";

export class CheckoutRateLimitError extends Error {}

export interface CreatePaymentSessionParams {
  termsAccepted: boolean;
  gameSlug: string;
  gameName?: string;
  packageId: string;
  packageNameEn?: string;
  packageNameKm?: string;
  accountDisplay: string;
  playerIdRaw?: string;
  zoneId?: string;
  server?: string;
  verifiedNickname?: string;
  promoCode?: string;
  discountUsd?: number;
  amountUsd: number;
  paymentMethod: "khqr";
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

// Standalone demos must be explicitly selected. A live API failure never creates a fake QR.
function standaloneDemo() {
  return import.meta.env.VITE_DEMO_ONLY === "true" || !globalThis.window?.location?.origin;
}

export async function createKhqrPaymentSession(
  params: CreatePaymentSessionParams
): Promise<KhqrPaymentSession> {
  if (params.termsAccepted !== true) throw new Error("Checkout terms must be accepted");
  if (!standaloneDemo()) {
    const res = await fetch("/api/khqr/create", {
      signal: AbortSignal.timeout(15000),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (res.status === 429) throw new CheckoutRateLimitError();
    if (!res.ok) throw new Error("Payment unavailable");
    const data = (await res.json()) as KhqrPaymentSession;
    if (!data?.orderId || !data.qrPayload || !(data.expiresAt > Date.now()) ||
        data.amountUsd !== params.amountUsd || !["live-khqr", "demo-khqr"].includes(data.mode ?? "")) {
      throw new Error("Invalid payment session");
    }
    return data;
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
    allowDemoSimulate: true,
    canAutoVerify: false,
  };
}

export async function verifyKhqrPaymentOnDemand(
  orderId: string,
  paymentToken?: string
): Promise<{
  paid: boolean;
  configured: boolean;
  order?: TopupOrder;
  status?: string;
  geoBlocked?: boolean;
  transactionRef?: string;
  message?: string;
}> {
  try {
    const res = await fetch("/api/khqr/check", {
      signal: AbortSignal.timeout(25000),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, paymentToken, mode: paymentToken ? "khqrpay" : "bakong" }),
    });
    if (!res.ok) {
      return { paid: false, configured: false, message: "Backend check unavailable." };
    }
    const result = await res.json();
    if (result?.paid === true && result.order?.orderId === orderId &&
        (!paymentToken || result.order.paymentConfirmed === true)) {
      return { ...result, configured: true };
    }
    return { paid: false, configured: result?.paid === false && result.configured === true, status: result?.status };
  } catch {
    return { paid: false, configured: false };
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
  return { submitted: false, telegramNotified: false };
}

/**
 * Demo payment confirmation (works both with backend and purely client-side).
 */
export async function confirmDemoPayment(orderId: string): Promise<{
  paid: boolean;
  transactionRef: string;
}> {
  if (!standaloneDemo()) {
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
      // Never turn a rejected simulation into a successful receipt.
    }
    return { paid: false, transactionRef: "" };
  }

  await new Promise((resolve) => window.setTimeout(resolve, 600));
  return {
    paid: true,
    transactionRef: `BKG-${orderId.replace(/[^A-Z0-9]/g, "")}`,
  };
}

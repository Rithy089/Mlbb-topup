import { STORE_CONFIG, usdToKhr } from "../config/store";
import type { KhqrPaymentSession, PaymentMethodId } from "../types/topup";

export interface CreatePaymentSessionParams {
  gameSlug: string;
  packageId: string;
  accountDisplay: string;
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

/**
 * Generates an EMVCo-style KHQR payload string for visual demo QR encoding.
 */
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
 * INTEGRATION POINT — ABA PayWay / Bakong KHQR Payment Gateway
 * Replace this mock session generator with a backend endpoint call that creates
 * a real Bakong KHQR / ABA PayWay transaction (e.g., `POST /api/payments/khqr`)
 * and returns `{ orderId, qrPayload, expiresAt }`.
 */
export async function createKhqrPaymentSession(
  params: CreatePaymentSessionParams
): Promise<KhqrPaymentSession> {
  const ttlSeconds = 5 * 60; // 5:00 countdown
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
  };
}

/**
 * INTEGRATION POINT — Payment Status Polling / Webhook Confirmation
 * In production, poll `GET /api/payments/:orderId/status` (backed by Bakong
 * check_transaction_by_md5 or ABA PayWay callback webhook) and dispatch the
 * top-up supplier order on your server once paid.
 */
export async function confirmDemoPayment(orderId: string): Promise<{
  paid: boolean;
  transactionRef: string;
}> {
  await new Promise((resolve) => window.setTimeout(resolve, 900));
  return {
    paid: true,
    transactionRef: `BKG-${orderId.replace(/[^A-Z0-9]/g, "")}`,
  };
}

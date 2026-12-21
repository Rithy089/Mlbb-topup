import { createHmac } from "node:crypto";
import { BakongKHQR } from "bakong-khqr";
import { safeSecretEqual } from "./auth.js";
import { sendTelegramOrderAlert } from "./telegramBot.js";
import { getOrderById, hasSupabase, upsertOrder } from "./orderStore.js";

function apiKey() {
  const key = process.env.KHQRPAY_API_KEY?.trim();
  if (!key) throw new Error("Missing KHQR PAY configuration");
  return key;
}

async function request(path, options = {}) {
  const response = await fetch("https://khqrpay.site/api/v1/" + path, {
    ...options,
    headers: { ...options.headers, Authorization: "Bearer " + apiKey() },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("KHQR PAY request failed");
  const data = await response.json();
  if (data?.ok !== true) throw new Error("KHQR PAY rejected the request");
  return data;
}

function matchesPayment(payment, amountUsd) {
  return payment?.type === "bakong" && /^\d{12}$/.test(String(payment.id)) &&
    (payment.currency == null || payment.currency === "USD") &&
    Number(payment.amount) === amountUsd;
}

// Vercel may run create and check on different machines. Authenticate the
// whole order and provider ID without trusting browser storage or a shared disk.
function signature(payload) {
  return createHmac("sha256", apiKey()).update("miku:khqrpay:v1:").update(payload).digest("base64url");
}

export async function createKhqrPaySession(order) {
  const data = await request("bakong/create", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": order.orderId },
    body: JSON.stringify({ amount: order.amountUsd }),
  });
  const expiresAt = Date.parse(data.expires_at);
  if (!matchesPayment(data, order.amountUsd) || data.status !== "Pending" ||
      !(expiresAt > Date.now()) || typeof data.qr !== "string" ||
      !BakongKHQR.verify(data.qr).isValid) {
    throw new Error("Invalid KHQR PAY session");
  }
  const qr = BakongKHQR.decode(data.qr).data;
  if (String(qr.transactionCurrency) !== "840" || Number(qr.transactionAmount) !== order.amountUsd) {
    throw new Error("Incorrect KHQR amount or currency");
  }
  const payload = Buffer.from(JSON.stringify({
    order, paymentId: String(data.id), expiresAt,
  })).toString("base64url");
  return {
    orderId: order.orderId,
    order,
    paymentToken: payload + "." + signature(payload),
    qrPayload: data.qr,
    merchantName: qr.merchantName,
    merchantCity: qr.merchantCity,
    amountUsd: order.amountUsd,
    amountKhr: order.amountKhr,
    paymentMethod: order.paymentMethod,
    expiresAt,
    ttlSeconds: Math.ceil((expiresAt - Date.now()) / 1000),
    mode: "live-khqr",
    canAutoVerify: true,
    allowDemoSimulate: false,
  };
}

// Only signed sessions reach this cache. Concurrent checks share one provider
// call and its side effects, even when the user changes networks.
const checks = new Map();
const pendingUntil = new Map();
const notified = new Map();

async function recordPayment(verified, deadline) {
  const paymentId = verified.paymentRef;
  const canPersist = !process.env.VERCEL || hasSupabase();
  let saved = false;
  if (canPersist) {
    const existing = await getOrderById(verified.orderId);
    if (existing) {
      if (!existing.paymentConfirmed || existing.paymentRef !== paymentId) {
        throw new Error("Order payment mismatch");
      }
      if (existing.status === "completed") return existing;
      if (existing.status !== "processing") throw new Error("Order is no longer active");
    } else {
      await upsertOrder(verified);
    }
    saved = true;
  }
  for (const [id, until] of notified) {
    if (until < Date.now()) notified.delete(id);
  }
  if (!notified.has(paymentId)) {
    const alert = await sendTelegramOrderAlert(
      verified,
      saved ? "Check the deposit and top up manually before confirming delivery."
        : "Payment received. Manual delivery tracking requires persistent storage.",
      { allowDelivery: saved }
    ).catch(() => ({ sent: false }));
    if (alert.sent) notified.set(paymentId, deadline);
  }
  return verified;
}

export async function checkKhqrPaySession(orderId, token) {
  if (typeof token !== "string" || token.length > 8192) return null;
  const [payload, mac, ...extra] = token.split(".");
  if (!payload || extra.length || !safeSecretEqual(mac, signature(payload))) return null;
  const { order, paymentId, expiresAt } = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (order.orderId !== orderId) return null;

  // Allow a brief final status check for payments made just before expiry.
  const deadline = expiresAt + 5 * 60_000;
  if (Date.now() > deadline) return { paid: false, status: "review" };
  const key = orderId + ":" + paymentId;
  if (pendingUntil.get(key) > Date.now() && Date.now() < expiresAt) {
    return { paid: false, status: "processing" };
  }
  if (!checks.has(key)) {
    const work = verifyPayment(order, paymentId, expiresAt, deadline, key).finally(() => checks.delete(key));
    checks.set(key, work);
  }
  return checks.get(key);
}

async function verifyPayment(order, paymentId, expiresAt, deadline, key) {
  if (notified.get(paymentId) > Date.now()) {
    const existing = await getOrderById(order.orderId);
    if (existing?.paymentConfirmed && existing.paymentRef === paymentId) {
      return { paid: true, status: existing.status, transactionRef: paymentId, order: existing };
    }
  }
  const { payment } = await request("payment?id=" + paymentId);
  if (!matchesPayment(payment, order.amountUsd) || String(payment.id) !== paymentId) {
    throw new Error("Unexpected KHQR PAY payment");
  }
  switch (payment.status) {
    case "Expired":
    case "Failed":
      return { paid: false, status: "expired" };
    case "UnderPaid":
      return { paid: false, status: "review" };
    case "Pending":
      if (pendingUntil.size >= 1024) pendingUntil.delete(pendingUntil.keys().next().value);
      pendingUntil.set(key, Date.now() + 8000);
      return { paid: false, status: Date.now() >= expiresAt ? "expired" : "processing" };
    case "Paid":
      break;
    default:
      throw new Error("Unknown KHQR PAY status");
  }

  const verified = { ...order, paymentRef: paymentId, paymentConfirmed: true };
  pendingUntil.delete(key);
  const saved = await recordPayment(verified, deadline);
  return { paid: true, status: saved.status, transactionRef: paymentId, order: saved };
}

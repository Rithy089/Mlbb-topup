import { protectApi } from "../../server/lib/apiGuard.js";
import { safeSecretEqual } from "../../server/lib/auth.js";
import { listOrders, patchOrderStatus } from "../../server/lib/orderStore.js";
import { dispatchTopupToSupplier } from "../../server/lib/supplierAdapter.js";
import { sendTelegramOrderAlert } from "../../server/lib/telegramBot.js";
import { loadLocalEnv } from "../../server/lib/env.js";

/**
 * Parses common ABA Merchant / ABA Mobile notification text formats:
 * - "$1.65 paid by SOKHA DARA..."
 * - "You received USD 1.65 from..."
 * - "KHR 6,765 paid by..."
 * - "6,765 KHR received..."
 * Also extracts an explicit Order ID (`KH-2026-XXXXXX`) if included in remark.
 */
export function parseAbaAlertText(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return null;

  const orderIdMatch = text.match(/\bKH-\d{4}-[A-Z0-9]{4,8}\b/i);
  const orderId = orderIdMatch ? orderIdMatch[0].toUpperCase() : null;

  // Match USD amounts: "$1.65", "USD 1.65", "1.65 USD"
  const usdMatch =
    text.match(/\$\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i) ||
    text.match(/\bUSD\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i) ||
    text.match(/([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*USD\b/i);

  if (usdMatch) {
    const amountUsd = Number(usdMatch[1].replace(/,/g, ""));
    if (Number.isFinite(amountUsd) && amountUsd > 0) {
      return { currency: "USD", amountUsd: Number(amountUsd.toFixed(2)), orderId };
    }
  }

  // Match KHR amounts: "KHR 6,765", "6,765 KHR", "6,765 ៛"
  const khrMatch =
    text.match(/\bKHR\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i) ||
    text.match(/([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:KHR|៛)/i);

  if (khrMatch) {
    const amountKhr = Math.round(Number(khrMatch[1].replace(/,/g, "")));
    if (Number.isFinite(amountKhr) && amountKhr > 0) {
      return { currency: "KHR", amountKhr, orderId };
    }
  }

  return orderId ? { currency: null, orderId } : null;
}

/**
 * Unlimited $0 ABA Alert Auto-Matcher Webhook (`POST /api/payments/aba-alert`)
 * Forward incoming ABA Merchant notifications (via MacroDroid / Tasker / Telegram Userbot)
 * with header `x-webhook-secret: <PAYMENT_WEBHOOK_SECRET>` and JSON `{ "text": "..." }`.
 */
async function handler(req, res) {
  loadLocalEnv();

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const configuredSecret = (process.env.PAYMENT_WEBHOOK_SECRET || "").trim();
  const incomingSecret =
    req.headers?.["x-webhook-secret"] ||
    req.body?.secret ||
    req.query?.secret ||
    "";

  if (!configuredSecret) {
    return res.status(503).json({ error: "PAYMENT_WEBHOOK_SECRET is not configured on server" });
  }

  if (!safeSecretEqual(incomingSecret, configuredSecret)) {
    return res.status(401).json({ error: "Invalid webhook secret" });
  }

  try {
    const text = req.body?.text || req.body?.message || req.body?.notification || "";
    const parsed = parseAbaAlertText(text);

    if (!parsed) {
      return res.status(400).json({
        matched: false,
        error: "Could not parse payment amount or Order ID from alert text.",
      });
    }

    const recentOrders = await listOrders("");
    const now = Date.now();
    const MATCH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

    const pending = recentOrders.filter(
      (o) =>
        !o.paymentConfirmed &&
        o.status === "processing" &&
        now - new Date(o.createdAt).getTime() <= MATCH_WINDOW_MS
    );

    let matchedOrder = null;

    // 1. Exact Order ID match in remark takes highest priority
    if (parsed.orderId) {
      matchedOrder = pending.find((o) => o.orderId === parsed.orderId) || null;
    }

    // 2. Exact USD or KHR amount match against most recent pending order
    if (!matchedOrder && parsed.currency === "USD" && parsed.amountUsd) {
      matchedOrder =
        pending.find((o) => Math.abs(Number(o.amountUsd) - parsed.amountUsd) < 0.005) ||
        null;
    } else if (!matchedOrder && parsed.currency === "KHR" && parsed.amountKhr) {
      matchedOrder =
        pending.find((o) => Math.abs(Number(o.amountKhr) - parsed.amountKhr) <= 50) ||
        null;
    }

    if (!matchedOrder) {
      return res.status(200).json({
        matched: false,
        parsed,
        message: "No matching pending order found within the last 15 minutes.",
      });
    }

    const supplier = await dispatchTopupToSupplier(matchedOrder);
    const updated = await patchOrderStatus(matchedOrder.orderId, "completed", {
      paymentRef: `ABA-AUTO-${Date.now().toString().slice(-6)}`,
      supplierRef: supplier.supplierRef,
    });

    await sendTelegramOrderAlert(
      updated,
      supplier.dispatched
        ? `Auto-matched ABA alert & delivered via ${supplier.mode} (${supplier.supplierRef})`
        : "Auto-matched ABA payment alert! Customer receipt shown automatically."
    );

    return res.status(200).json({
      matched: true,
      orderId: updated.orderId,
      status: updated.status,
      supplier,
    });
  } catch (err) {
    return res.status(500).json({
      matched: false,
      error: "ABA alert webhook failed",
    });
  }
}

export default protectApi("aba", handler);

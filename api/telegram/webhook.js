import { protectApi } from "../../server/lib/apiGuard.js";
import { safeSecretEqual } from "../../server/lib/auth.js";
import { loadLocalEnv } from "../../server/lib/env.js";
import { getOrderById, markDelivered, patchOrderStatus } from "../../server/lib/orderStore.js";
import { dispatchTopupToSupplier } from "../../server/lib/supplierAdapter.js";
import {
  answerTelegramCallback,
  editTelegramOrderAlert,
  isTelegramAdmin,
} from "../../server/lib/telegramBot.js";

/**
 * Telegram Bot Webhook (`POST /api/telegram/webhook`)
 * Handles Admin inline button clicks:
 * - `deliver:<orderId>` -> records manual delivery of a verified payment
 * - `approve:<orderId>` -> marks order completed (and dispatches to MooGold/Smile.One if configured)
 * - `reject:<orderId>`  -> marks order expired
 */
async function handler(req, res) {
  loadLocalEnv();

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  const incomingSecret = req.headers?.["x-telegram-bot-api-secret-token"] || "";
  if (!webhookSecret || !safeSecretEqual(incomingSecret, webhookSecret)) {
    return res.status(401).json({ error: "Invalid Telegram webhook secret" });
  }

  try {
    await handleTelegramCallback(req.body?.callback_query);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: "Webhook failed" });
  }
}

// Called only for authenticated webhooks or updates pulled directly from Telegram.
export async function handleTelegramCallback(callback) {
  if (!callback?.data || !callback.id) return;
  const match = /^(deliver|approve|reject):(KH-\d{4}-[A-Z0-9]{4,16})$/.exec(callback.data);
  if (!match) return;
  const [, action, orderId] = match;
  const chatId = callback.message?.chat?.id;
  const messageId = callback.message?.message_id;

  if (!messageId || !(await isTelegramAdmin(callback))) {
    return answerTelegramCallback(callback.id, "Only the configured chat's admins can update orders.");
  }

  const order = await getOrderById(orderId);
  if (!order) {
    return answerTelegramCallback(callback.id, `Order ${orderId} not found`);
  }

  if (action === "deliver") {
    if (!order.paymentConfirmed || !/^\d{12}$/.test(order.paymentRef) ||
        !["processing", "completed"].includes(order.status) ||
        !callback.message.text?.includes(orderId)) {
      return answerTelegramCallback(callback.id, "Delivery requires a verified paid order.");
    }
    const updated = order.status === "processing" ? await markDelivered(orderId) : null;
    const delivered = updated ?? await getOrderById(orderId);
    if (delivered?.status !== "completed") {
      return answerTelegramCallback(callback.id, "Delivery could not be saved. Please try again.");
    }
    await answerTelegramCallback(callback.id, updated ? "✅ Delivery recorded" : "Already delivered");
    await editTelegramOrderAlert(chatId, messageId, delivered);
    return;
  }

  if (order.paymentConfirmed || order.status !== "processing") {
    return answerTelegramCallback(callback.id, "This order cannot be approved or rejected.");
  }

  if (action === "approve") {
    const supplier = await dispatchTopupToSupplier(order);
    const updated = await patchOrderStatus(orderId, "completed", {
      supplierRef: supplier.supplierRef,
    });
    await answerTelegramCallback(callback.id, `✅ Order ${orderId} completed!`);
    if (updated) await editTelegramOrderAlert(chatId, messageId, updated);
  } else if (action === "reject") {
    const updated = await patchOrderStatus(orderId, "expired");
    await answerTelegramCallback(callback.id, `❌ Order ${orderId} marked expired.`);
    if (updated) await editTelegramOrderAlert(chatId, messageId, updated);
  }
}

export default protectApi("telegram", handler);

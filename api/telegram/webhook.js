import { safeSecretEqual } from "../../server/lib/auth.js";
import { loadLocalEnv } from "../../server/lib/env.js";
import { getOrderById, patchOrderStatus } from "../../server/lib/orderStore.js";
import { dispatchTopupToSupplier } from "../../server/lib/supplierAdapter.js";
import {
  answerTelegramCallback,
  editTelegramMessageText,
} from "../../server/lib/telegramBot.js";

/**
 * Telegram Bot Webhook (`POST /api/telegram/webhook`)
 * Handles Admin inline button clicks:
 * - `approve:<orderId>` -> marks order completed (and dispatches to MooGold/Smile.One if configured)
 * - `reject:<orderId>`  -> marks order expired
 */
export default async function handler(req, res) {
  loadLocalEnv();

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  if (webhookSecret) {
    const incomingSecret = req.headers?.["x-telegram-bot-api-secret-token"] || "";
    if (!safeSecretEqual(incomingSecret, webhookSecret)) {
      return res.status(401).json({ error: "Invalid Telegram webhook secret" });
    }
  }

  try {
    const callback = req.body?.callback_query;
    if (!callback?.data) {
      return res.status(200).json({ ok: true });
    }

    const [action, orderId] = String(callback.data).split(":");
    const chatId = callback.message?.chat?.id;
    const messageId = callback.message?.message_id;

    // Optional admin chat verification
    if (
      process.env.TELEGRAM_CHAT_ID &&
      String(chatId) !== String(process.env.TELEGRAM_CHAT_ID)
    ) {
      await answerTelegramCallback(callback.id, "Unauthorized admin chat");
      return res.status(200).json({ ok: true });
    }

    const order = await getOrderById(orderId);
    if (!order) {
      await answerTelegramCallback(callback.id, `Order ${orderId} not found`);
      return res.status(200).json({ ok: true });
    }

    if (action === "approve") {
      const supplier = await dispatchTopupToSupplier(order);
      const updated = await patchOrderStatus(orderId, "completed", {
        supplierRef: supplier.supplierRef,
      });
      await answerTelegramCallback(callback.id, `✅ Order ${orderId} completed!`);
      if (chatId && messageId) {
        await editTelegramMessageText(
          chatId,
          messageId,
          `✅ *APPROVED & COMPLETED*\n\nOrder: \`${updated.orderId}\`\nGame: ${updated.gameName}\nAccount: \`${updated.accountDisplay}\`\nPackage: ${updated.packageNameEn}\nTotal: $${Number(updated.amountUsd).toFixed(2)}`
        );
      }
    } else if (action === "reject") {
      await patchOrderStatus(orderId, "expired");
      await answerTelegramCallback(callback.id, `❌ Order ${orderId} marked expired.`);
      if (chatId && messageId) {
        await editTelegramMessageText(
          chatId,
          messageId,
          `❌ *REJECTED / EXPIRED*\n\nOrder: \`${orderId}\``
        );
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Webhook failed" });
  }
}

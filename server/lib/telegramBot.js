import { loadLocalEnv } from "./env.js";

/**
 * Sends a rich order alert to the store admin's Telegram chat with
 * inline [Approve & Complete] / [Reject] buttons for $0-capital manual fulfillment.
 */
export async function sendTelegramOrderAlert(order, note = "") {
  loadLocalEnv();
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    return { sent: false, reason: "Telegram env vars not configured" };
  }

  const lines = [
    `🎮 *NEW TOP-UP ORDER*`,
    ``,
    `🧾 *Order ID:* \`${order.orderId}\``,
    `🕹 *Game:* ${escapeMd(order.gameName)}`,
    `💎 *Package:* ${escapeMd(order.packageNameEn)}`,
    `🆔 *Account:* \`${order.accountDisplay}\``,
    order.verifiedNickname ? `👤 *Nickname:* ${escapeMd(order.verifiedNickname)}` : null,
    `🏦 *Method:* ${String(order.paymentMethod || "khqr").toUpperCase()}`,
    `💰 *Total:* $${Number(order.amountUsd).toFixed(2)} (${Number(order.amountKhr).toLocaleString("en-US")} ៛)`,
    order.paymentRef ? `🔖 *Payment Ref:* \`${order.paymentRef}\`` : null,
    `📌 *Status:* ${String(order.status).toUpperCase()}`,
    note ? `📝 *Note:* ${escapeMd(note)}` : null,
  ].filter(Boolean);

  const body = {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "Markdown",
    ...(order.status !== "completed"
      ? {
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Approve & Complete", callback_data: `approve:${order.orderId}` },
                { text: "❌ Reject / Expire", callback_data: `reject:${order.orderId}` },
              ],
            ],
          },
        }
      : {}),
  };

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return { sent: res.ok, status: res.status };
}

export async function answerTelegramCallback(callbackQueryId, text) {
  loadLocalEnv();
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;
  await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
  }).catch(() => {});
}

export async function editTelegramMessageText(chatId, messageId, text) {
  loadLocalEnv();
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;
  await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: "Markdown",
    }),
  }).catch(() => {});
}

function escapeMd(value) {
  return String(value || "").replace(/[_*[\]()~`>#+\-=|{}.!]/g, "\\$&");
}

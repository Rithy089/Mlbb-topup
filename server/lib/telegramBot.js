import { mcggId } from "../../shared/playerFormats.js";
import { loadLocalEnv } from "./env.js";

export async function telegramRequest(method, body, timeout = 5000) {
  loadLocalEnv();
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Telegram is not configured");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    const error = new Error("Telegram request failed");
    error.status = response.status;
    throw error;
  }
  return data.result;
}

export async function isTelegramAdmin(callback) {
  const chat = callback.message?.chat;
  const sender = callback.from;
  if (!chat?.id || !sender?.id || sender.is_bot ||
      String(chat.id) !== process.env.TELEGRAM_CHAT_ID?.trim()) return false;
  if (chat.type === "private") return sender.id === chat.id;
  if (!["group", "supergroup"].includes(chat.type)) return false;
  const admins = await telegramRequest("getChatAdministrators", { chat_id: chat.id });
  return admins.some(admin => admin.user.id === sender.id &&
    ["creator", "administrator"].includes(admin.status));
}

function html(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function gameAccount(order) {
  const display = String(order.accountDisplay || order.playerIdRaw || "").trim();
  // Older orders and Supabase rows can have the zone only in accountDisplay.
  const pair = /^(\d{5,12})\s*\((\d{4,5})\)$/.exec(display);
  if (order.gameSlug === "mlbb" || order.gameSlug === "mcgg" || (!order.gameSlug && pair)) {
    const player = String(order.playerIdRaw || pair?.[1] || display).trim();
    const zone = String(order.zoneId || pair?.[2] || "").trim();
    const playerFormat = order.gameSlug === "mcgg" ? mcggId : /^\d{6,12}$/;
    if (playerFormat.test(player) && /^\d{4,5}$/.test(zone)) {
      return { display: `${player} (${zone})`, copy: `${player} ${zone}` };
    }
  }
  return { display, copy: String(order.playerIdRaw || display).trim() };
}

function orderHeading(order) {
  if (order.status === "expired") return "🔴 REJECTED / EXPIRED";
  if (order.status === "completed") {
    return order.paymentConfirmed ? "✅ DELIVERED" : "✅ ORDER COMPLETED";
  }
  return order.paymentConfirmed ? "💰 PAID · Awaiting delivery" : "🟠 Payment review";
}

function orderMessage(order, note = "", allowDelivery = false) {
  const account = gameAccount(order);
  const keyboard = [];
  if (account.copy && account.copy.length <= 256 && order.status !== "expired") {
    keyboard.push([{
      text: "📋 Copy Game ID", style: "primary", copy_text: { text: account.copy },
    }]);
  }
  if (order.status === "processing") {
    if (order.paymentConfirmed && allowDelivery) {
      keyboard.push([{
        text: "✅ Mark as Delivered", style: "success", callback_data: `deliver:${order.orderId}`,
      }]);
    } else if (!order.paymentConfirmed) {
      keyboard.push([
        { text: "✅ Approve & Complete", style: "success", callback_data: `approve:${order.orderId}` },
        { text: "❌ Reject / Expire", style: "danger", callback_data: `reject:${order.orderId}` },
      ]);
    }
  }

  const method = order.paymentMethod && order.paymentMethod !== "khqr"
    ? order.paymentMethod.toUpperCase() : "Bakong KHQR";
  const total = `$${Number(order.amountUsd).toFixed(2)}  ·  ${Number(order.amountKhr).toLocaleString("en-US")} ៛`;
  const timestamp = new Date(order.completedAt || order.createdAt);
  const time = Number.isFinite(timestamp.getTime()) && timestamp.toLocaleString("en-GB", {
    timeZone: "Asia/Phnom_Penh", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
  const player = [
    order.verifiedNickname && `Player   <b>${html(order.verifiedNickname)}</b>`,
    `Game ID   <b>${html(account.display)}</b>`,
  ].filter(Boolean).join("\n");

  const sections = [
    `<b>${orderHeading(order)}</b>\nMIKU TOPUP  ·  ${html(method)}`,
    `🎮 <b>${html(order.gameName)}</b>\n🎁 <b>${html(order.packageNameEn)}</b>\n<blockquote>${player}</blockquote>`,
    [
      `Total   <b>${total}</b>`,
      `Order   <code>${html(order.orderId)}</code>`,
      order.paymentRef && `Ref   <code>${html(order.paymentRef)}</code>`,
      time && `${order.completedAt ? "Completed" : "Ordered"}   ${time} (Cambodia)`,
    ].filter(Boolean).join("\n"),
    note && `<i>${html(note)}</i>`,
  ];

  return {
    text: sections.filter(Boolean).join("\n\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  };
}

export async function sendTelegramOrderAlert(order, note = "", { allowDelivery = false } = {}) {
  loadLocalEnv();
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!process.env.TELEGRAM_BOT_TOKEN || !chatId) {
    return { sent: false, reason: "Telegram env vars not configured" };
  }
  await telegramRequest("sendMessage", {
    chat_id: chatId,
    ...orderMessage(order, note, allowDelivery),
  }, 4000);
  return { sent: true };
}

export async function answerTelegramCallback(callbackQueryId, text) {
  await telegramRequest("answerCallbackQuery", { callback_query_id: callbackQueryId, text }).catch(() => {});
}

export async function editTelegramOrderAlert(chatId, messageId, order) {
  await telegramRequest("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    ...orderMessage(order),
  }).catch(() => {});
}

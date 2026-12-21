import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import webhook, { handleTelegramCallback } from "../../api/telegram/webhook.js";
import orders from "../../api/orders.js";
import { getOrderById, upsertOrder } from "../lib/orderStore.js";
import { dispatchTopupToSupplier } from "../lib/supplierAdapter.js";
import { sendTelegramOrderAlert } from "../lib/telegramBot.js";
import { listenForDeliveryButtons } from "../lib/telegramPolling.js";

// Run the real local order store against an isolated filesystem.
vi.mock("node:fs", () => {
  const files = new Map();
  return { default: {
    existsSync: path => files.has(path),
    readFileSync: path => files.get(path),
    mkdirSync: () => {},
    writeFileSync: (path, data) => files.set(path, data),
    renameSync: (from, to) => files.set(to, files.get(from)),
  } };
});
vi.mock("../lib/supplierAdapter.js", () => ({ dispatchTopupToSupplier: vi.fn() }));

const order = {
  orderId: "KH-2026-ABCDEF1234567890", paymentConfirmed: true, paymentRef: "123456789012",
  status: "processing", gameName: "MLBB", packageNameEn: "55 Diamonds",
  gameSlug: "mlbb", playerIdRaw: "316649525", zoneId: "1111",
  accountDisplay: "316649525 (1111)", amountUsd: 0.93, amountKhr: 3813,
  createdAt: "2026-12-21T18:05:00.000Z",
};
const callback = {
  id: "tap", data: "deliver:" + order.orderId, from: { id: 42 },
  message: { message_id: 17, chat: { id: -1001, type: "supergroup" }, text: order.orderId },
};
const calls = [];
function response() {
  return {
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
}

describe("Manual Telegram delivery", () => {
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "test");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "fake");
    vi.stubEnv("TELEGRAM_CHAT_ID", "-1001");
    vi.stubEnv("SUPABASE_URL", "");
    calls.length = 0;
    vi.stubGlobal("fetch", vi.fn(async (url, options) => {
      const method = url.split("/").pop();
      const body = JSON.parse(options.body);
      calls.push({ method, body });
      let result = true;
      if (method === "getChatAdministrators") result = [{ status: "creator", user: { id: 42 } }];
      if (method === "getWebhookInfo") result = { url: "" };
      if (method === "getUpdates") {
        if (body.offset) return Response.json({ ok: false }, { status: 409 });
        result = [{ update_id: 77, callback_query: callback }];
      }
      return Response.json({ ok: true, result });
    }));
    await upsertOrder({ ...order });
  });
  afterEach(() => {
    expect(dispatchTopupToSupplier).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("copies the ID and zone without parentheses and removes only the delivery action on completion", async () => {
    await sendTelegramOrderAlert(order, "", { allowDelivery: true });
    const copyButton = {
      text: "📋 Copy Game ID", style: "primary", copy_text: { text: "316649525 1111" },
    };
    const alert = calls[0].body;
    expect(alert.parse_mode).toBe("HTML");
    expect(alert.text).toContain("316649525 (1111)");
    expect(alert.text).toContain("22 Dec 2026, 01:05 (Cambodia)");
    expect(alert.text).toContain("$0.93  ·  3,813 ៛");
    expect(alert.reply_markup.inline_keyboard).toEqual([
      [copyButton],
      [{ text: "✅ Mark as Delivered", style: "success", callback_data: callback.data }],
    ]);
    const res = response();
    await webhook({
      method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "test" },
      body: { callback_query: callback },
    }, res);
    expect(res.code).toBe(200);
    const saved = await getOrderById(order.orderId);
    expect(saved.status).toBe("completed");
    expect(saved.completedAt).toBeTruthy();
    expect(calls.at(-1)).toMatchObject({
      method: "editMessageText",
      body: { message_id: 17, text: expect.stringContaining("DELIVERED"), reply_markup: { inline_keyboard: [[copyButton]] } },
    });
    expect(calls.at(-1).body.text).toContain("316649525 (1111)");
    expect(calls.at(-1).body.text).not.toContain("Awaiting delivery");
    await handleTelegramCallback(callback);
    expect((await getOrderById(order.orderId)).completedAt).toBe(saved.completedAt);
    const lookup = response();
    await orders({ method: "GET", query: { q: order.orderId } }, lookup);
    expect(lookup.data.orders[0].status).toBe("completed");
    expect(lookup.data.orders[0].paymentRef).toBeUndefined();
  });

  it("handles stored accounts without a separate zone and escapes Telegram HTML", async () => {
    await sendTelegramOrderAlert({
      ...order, zoneId: undefined, accountDisplay: "316649525 (01234)",
      verifiedNickname: "សុខា <b> & _KH",
    }, "Verify <amount> & receipt");
    const { text, reply_markup } = calls[0].body;
    expect(text).toContain("316649525 (01234)");
    expect(text).toContain("សុខា &lt;b&gt; &amp; _KH");
    expect(text).toContain("Verify &lt;amount&gt; &amp; receipt");
    expect(reply_markup.inline_keyboard).toEqual([[
      expect.objectContaining({ copy_text: { text: "316649525 01234" } }),
    ]]);
  });

  it("copies other game IDs unchanged and preserves separate payment review actions", async () => {
    await sendTelegramOrderAlert({
      ...order, gameSlug: "valorant", playerIdRaw: "Sokha_KH#SEA", zoneId: "",
      accountDisplay: "Sokha_KH#SEA", paymentConfirmed: false,
    });
    const { text, reply_markup } = calls[0].body;
    expect(text).toContain("Payment review");
    expect(text).not.toContain("PAID");
    const [copy, review] = reply_markup.inline_keyboard;
    expect(copy[0].copy_text.text).toBe("Sokha_KH#SEA");
    expect(copy[0].callback_data).toBeUndefined();
    expect(review.map(button => button.callback_data)).toEqual([
      "approve:" + order.orderId, "reject:" + order.orderId,
    ]);
  });

  it("receives button taps locally without a webhook", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await listenForDeliveryButtons();
      expect((await getOrderById(order.orderId)).status).toBe("completed");
      expect(calls.at(-1).body.offset).toBe(78);
    } finally {
      warn.mockRestore();
    }
  });

  it("blocks unauthenticated webhooks, other chats and non-admins", async () => {
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "");
    const res = response();
    await webhook({ method: "POST", headers: { "content-type": "application/json" }, body: { callback_query: callback } }, res);
    expect(res.code).toBe(401);
    await handleTelegramCallback({ ...callback, from: { id: 43 } });
    await handleTelegramCallback({ ...callback, message: { ...callback.message, chat: { id: 42, type: "private" } } });
    expect((await getOrderById(order.orderId)).status).toBe("processing");
  });

  it("rejects legacy actions for paid orders and delivery for unverified orders", async () => {
    for (const action of ["approve", "reject"]) {
      await handleTelegramCallback({ ...callback, data: action + ":" + order.orderId });
    }
    expect((await getOrderById(order.orderId)).status).toBe("processing");
    await upsertOrder({ ...order, paymentConfirmed: false });
    await handleTelegramCallback(callback);
    expect((await getOrderById(order.orderId)).status).toBe("processing");
  });
});

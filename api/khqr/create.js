import { clientKey, protectApi } from "../../server/lib/apiGuard.js";
import { validPlayer } from "../../server/lib/account.js";
import { randomBytes } from "node:crypto";
import { paymentProvider } from "../../server/lib/env.js";
import { createKhqrPaySession } from "../../server/lib/khqrPay.js";
import { createDynamicKhqr, generateServerOrderId } from "../../server/lib/bakongKhqr.js";
import { resolveAuthoritativePrice } from "../../server/lib/catalogPricing.js";
import { upsertOrder } from "../../server/lib/orderStore.js";

const recentCheckouts = new Map();

// Reject double-submits rather than handing a previous customer's QR to a
// different browser behind a shared mobile network.
async function createOnce(req, res, order) {
  const key = JSON.stringify([clientKey(req), order.gameSlug, order.packageId, order.accountDisplay]);
  const now = Date.now();
  const until = recentCheckouts.get(key);
  if (until > now) {
    res.setHeader?.("Retry-After", String(Math.ceil((until - now) / 1000)));
    return res.status(429).json({ error: "Checkout already requested" });
  }
  if (recentCheckouts.size >= 512) recentCheckouts.delete(recentCheckouts.keys().next().value);
  recentCheckouts.set(key, now + 10_000);
  try {
    return res.status(200).json(await createKhqrPaySession(order));
  } catch {
    recentCheckouts.delete(key);
    return res.status(502).json({ error: "Unable to create a verified KHQR PAY code" });
  }
}

async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (req.body?.termsAccepted !== true) {
      return res.status(400).json({ error: "Checkout terms must be accepted" });
    }
    const {
      gameSlug,
      packageId,
      accountDisplay,
      playerIdRaw,
      zoneId = "",
      server = "",
      verifiedNickname,
      paymentMethod = "khqr",
      promoCode,
      currency,
    } = req.body || {};

    const fields = [gameSlug, packageId, accountDisplay ?? "", playerIdRaw ?? "", zoneId,
      verifiedNickname ?? "", promoCode ?? ""];
    if (!fields.every(value => typeof value === "string" && value.length <= 100 && !/[\u0000-\u001f`]/.test(value)) ||
        !(accountDisplay || playerIdRaw)?.trim() ||
        paymentMethod !== "khqr" ||
        (currency !== undefined && !["USD", "KHR"].includes(currency))) {
      return res.status(400).json({ error: "Invalid checkout details" });
    }

    // Security: Always compute real USD price & promo discount strictly on the server
    const pricing = resolveAuthoritativePrice({ gameSlug, packageId, promoCode });
    if (!pricing.ok) {
      return res.status(400).json({ error: pricing.error });
    }

    const provider = paymentProvider();
    if (!["bakong", "khqrpay"].includes(provider)) {
      return res.status(503).json({ error: "Unknown payment provider" });
    }
    if (provider === "khqrpay") {
      if (!validPlayer(gameSlug, playerIdRaw, zoneId, server)) {
        return res.status(400).json({ error: "Invalid game account" });
      }
      if (!process.env.KHQRPAY_API_KEY?.trim()) {
        return res.status(503).json({ error: "KHQR PAY is not configured" });
      }
    }
    const orderId = provider === "khqrpay"
      ? `KH-${new Date().getFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`
      : generateServerOrderId();

    const order = {
      orderId,
      gameSlug,
      gameName: pricing.gameName,
      packageId,
      packageNameEn: pricing.packageNameEn,
      packageNameKm: pricing.packageNameKm,
      accountDisplay: provider === "khqrpay"
        ? gameSlug === "mlbb" || gameSlug === "mcgg" ? `${playerIdRaw} (${zoneId})`
          : gameSlug === "genshin-impact" ? `${playerIdRaw} • ${server || "Asia"}` : playerIdRaw
        : accountDisplay || playerIdRaw || "",
      playerIdRaw: playerIdRaw || "",
      zoneId,
      verifiedNickname: verifiedNickname || undefined,
      paymentMethod,
      promoCode: pricing.promoCode,
      discountUsd: pricing.discountUsd,
      amountUsd: pricing.finalUsd,
      amountKhr: Math.round(pricing.finalUsd * 4100),
      status: "processing",
      createdAt: new Date().toISOString(),
    };

    if (provider === "khqrpay") {
      return createOnce(req, res, order);
    }

    const khqr = createDynamicKhqr({ orderId, amountUsd: pricing.finalUsd, currency, ttlSeconds: 300 });
    order.khqrMd5 = khqr.md5;
    await upsertOrder(order);

    return res.status(200).json({
      ...khqr,
      paymentMethod,
      order,
    });
  } catch (err) {
    return res.status(500).json({
      error: "Failed to generate KHQR session",
    });
  }
}

export default protectApi("create", handler);

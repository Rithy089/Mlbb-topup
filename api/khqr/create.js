import { createDynamicKhqr, generateServerOrderId } from "../../server/lib/bakongKhqr.js";
import { resolveAuthoritativePrice } from "../../server/lib/catalogPricing.js";
import { upsertOrder } from "../../server/lib/orderStore.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      gameSlug,
      packageId,
      accountDisplay,
      playerIdRaw,
      zoneId = "",
      verifiedNickname,
      paymentMethod = "khqr",
      promoCode,
      currency,
    } = req.body || {};

    if (!gameSlug || !packageId) {
      return res.status(400).json({ error: "Missing required gameSlug or packageId" });
    }

    // Security: Always compute real USD price & promo discount strictly on the server
    const pricing = resolveAuthoritativePrice({ gameSlug, packageId, promoCode });
    if (!pricing.ok) {
      return res.status(400).json({ error: pricing.error });
    }

    const orderId = generateServerOrderId();
    const khqr = createDynamicKhqr({
      orderId,
      amountUsd: pricing.finalUsd,
      currency,
      ttlSeconds: 300,
    });

    const order = {
      orderId,
      gameSlug,
      gameName: pricing.gameName,
      packageId,
      packageNameEn: pricing.packageNameEn,
      packageNameKm: pricing.packageNameKm,
      accountDisplay: accountDisplay || playerIdRaw || "",
      playerIdRaw: playerIdRaw || "",
      zoneId,
      verifiedNickname: verifiedNickname || undefined,
      paymentMethod,
      promoCode: pricing.promoCode,
      discountUsd: pricing.discountUsd,
      amountUsd: khqr.amountUsd,
      amountKhr: khqr.amountKhr,
      khqrMd5: khqr.md5,
      status: "processing",
      createdAt: new Date().toISOString(),
    };

    await upsertOrder(order);

    return res.status(200).json({
      ...khqr,
      paymentMethod,
      order,
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || "Failed to generate KHQR session",
    });
  }
}

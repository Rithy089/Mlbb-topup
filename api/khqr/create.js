import { createDynamicKhqr, generateServerOrderId } from "../../server/lib/bakongKhqr.js";
import { upsertOrder } from "../../server/lib/orderStore.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      gameSlug,
      gameName,
      packageId,
      packageNameEn,
      packageNameKm,
      accountDisplay,
      playerIdRaw,
      zoneId = "",
      verifiedNickname,
      paymentMethod = "khqr",
      promoCode,
      discountUsd = 0,
      amountUsd,
      currency = "USD",
    } = req.body || {};

    if (!gameSlug || !packageId || !amountUsd || Number(amountUsd) <= 0) {
      return res.status(400).json({ error: "Missing required payment fields" });
    }

    const orderId = generateServerOrderId();
    const khqr = createDynamicKhqr({
      orderId,
      amountUsd: Number(amountUsd),
      currency,
      ttlSeconds: 300,
    });

    const order = {
      orderId,
      gameSlug,
      gameName: gameName || gameSlug,
      packageId,
      packageNameEn: packageNameEn || packageId,
      packageNameKm: packageNameKm || packageNameEn || packageId,
      accountDisplay: accountDisplay || playerIdRaw || "",
      playerIdRaw: playerIdRaw || "",
      zoneId,
      verifiedNickname: verifiedNickname || undefined,
      paymentMethod,
      promoCode: promoCode || undefined,
      discountUsd: Number(discountUsd || 0),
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

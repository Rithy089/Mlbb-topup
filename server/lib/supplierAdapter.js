import crypto from "node:crypto";
import { loadLocalEnv } from "./env.js";

/**
 * Pluggable Top-Up Fulfillment Adapter
 *
 * SUPPLIER_MODE options:
 * - "manual"   (Default, $0 upfront capital — you fulfill from Telegram alert)
 * - "moogold"  (Easiest low-deposit multi-game API, ~$10-$50 starter wallet)
 * - "smileone" (Cheapest wholesale MLBB Diamonds & Weekly Pass, ~$50-$100 deposit)
 */
export async function dispatchTopupToSupplier(order) {
  loadLocalEnv();
  const mode = (process.env.SUPPLIER_MODE || "manual").toLowerCase();

  if (mode === "moogold") {
    return dispatchMooGold(order);
  }
  if (mode === "smileone") {
    return dispatchSmileOne(order);
  }

  return {
    dispatched: false,
    mode: "manual",
    message: "Manual fulfillment mode active — notify admin on Telegram.",
  };
}

/**
 * MooGold API (`https://moogold.com/wp-json/v1/api/order/create_order`)
 * Map your internal package IDs to MooGold Variation IDs via MOOGOLD_SKU_MAP_JSON.
 */
async function dispatchMooGold(order) {
  const partnerId = process.env.MOOGOLD_PARTNER_ID;
  const secretKey = process.env.MOOGOLD_SECRET;
  if (!partnerId || !secretKey) {
    return { dispatched: false, mode: "moogold", message: "Missing MOOGOLD credentials" };
  }

  const skuMap = safeParseJson(process.env.MOOGOLD_SKU_MAP_JSON, {});
  const variationId = skuMap[order.packageId];
  if (!variationId) {
    return {
      dispatched: false,
      mode: "moogold",
      message: `No MooGold SKU mapped for ${order.packageId}`,
    };
  }

  const pathStr = "order/create_order";
  const payload = JSON.stringify({
    path: pathStr,
    data: {
      category: "1",
      "product-id": String(variationId),
      quantity: "1",
      "User ID": order.playerIdRaw,
      ...(order.zoneId ? { "Server ID": order.zoneId } : {}),
    },
    partnerOrderId: order.orderId,
  });

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const authSignature = crypto
    .createHmac("sha256", secretKey)
    .update(payload + timestamp + pathStr)
    .digest("hex");
  const basicAuth = Buffer.from(`${partnerId}:${secretKey}`).toString("base64");

  const res = await fetch("https://moogold.com/wp-json/v1/api/order/create_order", {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      timestamp,
      auth: authSignature,
      "Content-Type": "application/json",
    },
    body: payload,
  });
  const data = await res.json().catch(() => ({}));
  return {
    dispatched: res.ok && Boolean(data?.order_id),
    mode: "moogold",
    supplierRef: data?.order_id ? `MG-${data.order_id}` : undefined,
    raw: data,
  };
}

/**
 * Smile.One API (`https://www.smile.one/smilecoin/api/createorder`)
 * Cheapest direct MLBB wholesale pricing. Map packages in SMILEONE_SKU_MAP_JSON.
 */
async function dispatchSmileOne(order) {
  const uid = process.env.SMILEONE_UID;
  const email = process.env.SMILEONE_EMAIL;
  const key = process.env.SMILEONE_KEY;
  if (!uid || !email || !key) {
    return { dispatched: false, mode: "smileone", message: "Missing SMILEONE credentials" };
  }

  const skuMap = safeParseJson(process.env.SMILEONE_SKU_MAP_JSON, {});
  const productId = skuMap[order.packageId];
  if (!productId) {
    return {
      dispatched: false,
      mode: "smileone",
      message: `No Smile.One productid mapped for ${order.packageId}`,
    };
  }

  const time = Math.floor(Date.now() / 1000).toString();
  const params = {
    uid,
    email,
    product: "mobilelegends",
    productid: String(productId),
    userid: order.playerIdRaw,
    zoneid: order.zoneId || "",
    time,
  };

  // Standard Smile.One double-MD5 sorted signature
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const firstHash = crypto.createHash("md5").update(`${sorted}&${key}`).digest("hex");
  const sign = crypto.createHash("md5").update(firstHash).digest("hex");

  const form = new URLSearchParams({ ...params, sign });
  const res = await fetch("https://www.smile.one/smilecoin/api/createorder", {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const data = await res.json().catch(() => ({}));
  return {
    dispatched: res.ok && Number(data?.status) === 200,
    mode: "smileone",
    supplierRef: data?.order_id ? `SM1-${data.order_id}` : undefined,
    raw: data,
  };
}

function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

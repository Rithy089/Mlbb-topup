import fs from "node:fs";
import path from "node:path";
import { loadLocalEnv } from "./env.js";

const DATA_FILE = path.join(process.cwd(), "data", "orders.json");
const memoryOrders = new Map();

function hasSupabase() {
  loadLocalEnv();
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function supabaseHeaders() {
  return {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

function readLocalFile() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFile(orders) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(orders.slice(0, 200), null, 2));
  } catch {
    // On read-only serverless filesystems (e.g. Vercel without Supabase), fall back to memory map.
  }
}

export async function upsertOrder(order) {
  loadLocalEnv();
  memoryOrders.set(order.orderId, order);

  if (hasSupabase()) {
    const base = process.env.SUPABASE_URL.replace(/\/$/, "");
    const res = await fetch(`${base}/rest/v1/topup_orders?on_conflict=order_id`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(),
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        order_id: order.orderId,
        game_slug: order.gameSlug,
        game_name: order.gameName,
        package_id: order.packageId,
        package_name_en: order.packageNameEn,
        package_name_km: order.packageNameKm,
        account_display: order.accountDisplay,
        player_id_raw: order.playerIdRaw,
        verified_nickname: order.verifiedNickname || null,
        payment_method: order.paymentMethod,
        promo_code: order.promoCode || null,
        discount_usd: order.discountUsd || 0,
        amount_usd: order.amountUsd,
        amount_khr: order.amountKhr,
        khqr_md5: order.khqrMd5 || null,
        payment_ref: order.paymentRef || null,
        supplier_ref: order.supplierRef || null,
        status: order.status,
        created_at: order.createdAt,
        completed_at: order.completedAt || null,
      }),
    });
    if (res.ok) return order;
  }

  const list = readLocalFile().filter((o) => o.orderId !== order.orderId);
  list.unshift(order);
  writeLocalFile(list);
  return order;
}

export async function getOrderById(orderId) {
  loadLocalEnv();
  if (hasSupabase()) {
    const base = process.env.SUPABASE_URL.replace(/\/$/, "");
    const res = await fetch(
      `${base}/rest/v1/topup_orders?order_id=eq.${encodeURIComponent(orderId)}&limit=1`,
      { headers: supabaseHeaders() }
    );
    if (res.ok) {
      const rows = await res.json();
      if (rows?.[0]) return mapSupabaseRow(rows[0]);
    }
  }

  const local = readLocalFile().find((o) => o.orderId === orderId);
  return local || memoryOrders.get(orderId) || null;
}

export async function listOrders(query = "") {
  loadLocalEnv();
  const q = String(query || "").trim().toLowerCase();

  let orders = [];
  if (hasSupabase()) {
    const base = process.env.SUPABASE_URL.replace(/\/$/, "");
    const res = await fetch(
      `${base}/rest/v1/topup_orders?order=created_at.desc&limit=50`,
      { headers: supabaseHeaders() }
    );
    if (res.ok) {
      const rows = await res.json();
      orders = rows.map(mapSupabaseRow);
    }
  } else {
    const fileOrders = readLocalFile();
    const merged = new Map();
    for (const o of fileOrders) merged.set(o.orderId, o);
    for (const [id, o] of memoryOrders.entries()) merged.set(id, o);
    orders = [...merged.values()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (!q) return orders;
  return orders.filter(
    (o) =>
      o.orderId.toLowerCase().includes(q) ||
      (o.playerIdRaw && o.playerIdRaw.toLowerCase().includes(q)) ||
      (o.accountDisplay && o.accountDisplay.toLowerCase().includes(q)) ||
      (o.verifiedNickname && o.verifiedNickname.toLowerCase().includes(q)) ||
      (o.gameName && o.gameName.toLowerCase().includes(q))
  );
}

export async function patchOrderStatus(orderId, status, extra = {}) {
  const existing = await getOrderById(orderId);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...extra,
    status,
    completedAt:
      status === "completed"
        ? extra.completedAt || new Date().toISOString()
        : existing.completedAt,
  };
  await upsertOrder(updated);
  return updated;
}

function mapSupabaseRow(r) {
  return {
    orderId: r.order_id,
    gameSlug: r.game_slug,
    gameName: r.game_name,
    packageId: r.package_id,
    packageNameEn: r.package_name_en,
    packageNameKm: r.package_name_km,
    accountDisplay: r.account_display,
    playerIdRaw: r.player_id_raw,
    verifiedNickname: r.verified_nickname || undefined,
    paymentMethod: r.payment_method,
    promoCode: r.promo_code || undefined,
    discountUsd: Number(r.discount_usd || 0),
    amountUsd: Number(r.amount_usd),
    amountKhr: Number(r.amount_khr),
    khqrMd5: r.khqr_md5 || undefined,
    paymentRef: r.payment_ref || undefined,
    supplierRef: r.supplier_ref || undefined,
    status: r.status,
    createdAt: r.created_at,
    completedAt: r.completed_at || undefined,
  };
}

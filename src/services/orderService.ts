import { usdToKhr } from "../config/store";
import type { OrderStatus, TopupOrder } from "../types/topup";

const ORDERS_STORAGE_KEY = "khplay_demo_orders_v1";

const SAMPLE_INITIAL_ORDER: TopupOrder = {
  orderId: "KH-2026-ML88",
  gameSlug: "mlbb",
  gameName: "Mobile Legends: Bang Bang",
  packageId: "mlbb-weekly-pass",
  packageNameEn: "Weekly Diamond Pass",
  packageNameKm: "កញ្ចប់ Weekly Diamond Pass",
  accountDisplay: "184920341 (2514)",
  playerIdRaw: "184920341",
  verifiedNickname: "Rithy_KH",
  paymentMethod: "khqr",
  amountUsd: 1.67,
  amountKhr: usdToKhr(1.67),
  status: "completed",
  createdAt: new Date(Date.now() - 1000 * 60 * 38).toISOString(),
  completedAt: new Date(Date.now() - 1000 * 60 * 37).toISOString(),
};

function readRawOrders(): TopupOrder[] {
  if (typeof window === "undefined") return [SAMPLE_INITIAL_ORDER];
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify([SAMPLE_INITIAL_ORDER]));
      return [SAMPLE_INITIAL_ORDER];
    }
    const parsed = JSON.parse(raw) as TopupOrder[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify([SAMPLE_INITIAL_ORDER]));
      return [SAMPLE_INITIAL_ORDER];
    }
    return parsed;
  } catch {
    return [SAMPLE_INITIAL_ORDER];
  }
}

function writeRawOrders(orders: TopupOrder[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders.slice(0, 50)));
}

export function getOrders(): TopupOrder[] {
  return readRawOrders();
}

/**
 * INTEGRATION POINT — Top-Up Supplier Dispatch & Order Database
 * When moving to production, replace localStorage persistence with your backend
 * order API (`POST /api/orders` / `GET /api/orders?q=...`) and optionally notify
 * your Telegram ops channel (see existing `/api/order.js` serverless handler).
 */
export function saveOrder(order: TopupOrder): TopupOrder[] {
  const existing = readRawOrders();
  const filtered = existing.filter((o) => o.orderId !== order.orderId);
  const next = [order, ...filtered];
  writeRawOrders(next);
  return next;
}

export function updateOrderStatus(orderId: string, status: OrderStatus): TopupOrder[] {
  const existing = readRawOrders();
  const next = existing.map((o) =>
    o.orderId === orderId
      ? {
          ...o,
          status,
          completedAt: status === "completed" ? new Date().toISOString() : o.completedAt,
        }
      : o
  );
  writeRawOrders(next);
  return next;
}

export function searchOrders(query: string): TopupOrder[] {
  const q = query.trim().toLowerCase();
  const orders = readRawOrders();
  if (!q) return orders;
  return orders.filter(
    (o) =>
      o.orderId.toLowerCase().includes(q) ||
      o.playerIdRaw.toLowerCase().includes(q) ||
      o.accountDisplay.toLowerCase().includes(q) ||
      (o.verifiedNickname && o.verifiedNickname.toLowerCase().includes(q)) ||
      o.gameName.toLowerCase().includes(q)
  );
}

/**
 * Fetches live orders from `GET /api/orders` (Supabase / local server store) and merges
 * with localStorage orders so Telegram admin approvals appear immediately in Track Order.
 */
export async function syncOrdersWithBackend(query = ""): Promise<TopupOrder[]> {
  const local = searchOrders(query);
  if (typeof fetch !== "function" || typeof window === "undefined" || !window.location?.origin) {
    return local;
  }
  try {
    const trimmed = query.trim();
    let url: string;
    if (trimmed.length >= 4) {
      url = `/api/orders?q=${encodeURIComponent(trimmed)}`;
    } else {
      const localIds = local
        .map((o) => o.orderId)
        .filter(Boolean)
        .slice(0, 25);
      if (localIds.length === 0) return local;
      url = `/api/orders?ids=${encodeURIComponent(localIds.join(","))}`;
    }

    const res = await fetch(url);
    if (!res.ok) return local;
    const data = (await res.json()) as { orders?: TopupOrder[] };
    const remote = Array.isArray(data.orders) ? data.orders : [];
    if (remote.length === 0) return local;

    const mergedMap = new Map<string, TopupOrder>();
    for (const o of local) mergedMap.set(o.orderId, o);
    // Remote server state takes priority (e.g. Admin approved via Telegram)
    for (const o of remote) mergedMap.set(o.orderId, o);

    const merged = [...mergedMap.values()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (!trimmed) {
      writeRawOrders(merged);
    }
    return merged;
  } catch {
    return local;
  }
}

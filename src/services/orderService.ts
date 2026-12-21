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

type OrderUpdate = Pick<TopupOrder, "orderId" | "status" | "completedAt" | "paymentConfirmed">;
export type TrackedOrder = TopupOrder | OrderUpdate;
let retryAfter = 0;

// Account searches stay on this browser. The server sees only complete order IDs.
export async function syncOrdersWithBackend(query = ""): Promise<TrackedOrder[]> {
  const local = searchOrders(query);
  if (Date.now() < retryAfter || typeof fetch !== "function" || typeof window === "undefined" || !window.location?.origin) {
    return local;
  }
  try {
    const exact = query.trim().toUpperCase();
    const ids = /^KH-\d{4}-[A-Z0-9]{4,16}$/.test(exact)
      ? [exact]
      : local.filter(order => order.status === "processing").slice(0, 25).map(order => order.orderId);
    if (!ids.length) return local;
    const url = `/api/orders?ids=${encodeURIComponent(ids.join(","))}`;
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      const seconds = Number(res.headers.get("Retry-After")) || 15;
      retryAfter = Date.now() + Math.max(5, seconds) * 1000;
      return local;
    }
    const data = (await res.json()) as { orders?: OrderUpdate[] };
    const remote = Array.isArray(data.orders) ? data.orders : [];
    if (remote.length === 0) return local;
    const history = readRawOrders();
    const updates = new Map(remote.map(order => [order.orderId, order]));
    const updated = history.map(order => {
      const update = updates.get(order.orderId);
      if (!update || order.status === "completed") return order;
      return { ...order, ...update };
    });
    writeRawOrders(updated);
    const merged: TrackedOrder[] = searchOrders(query);
    if (updates.has(exact) && !history.some(order => order.orderId === exact)) {
      merged.unshift(updates.get(exact)!);
    }
    return merged;
  } catch {
    retryAfter = Date.now() + 15_000;
    return local;
  }
}

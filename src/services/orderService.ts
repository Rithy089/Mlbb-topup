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
  amountUsd: 1.65,
  amountKhr: usdToKhr(1.65),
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

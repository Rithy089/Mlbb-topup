import { isAdminRequest } from "../server/lib/auth.js";
import {
  getOrderById,
  listOrders,
  patchOrderStatus,
  upsertOrder,
} from "../server/lib/orderStore.js";

const ALLOWED_STATUSES = new Set(["processing", "completed", "expired"]);

export default async function handler(req, res) {
  try {
    const isAdmin = isAdminRequest(req);

    if (req.method === "GET") {
      const q = String(req.query?.q || "").trim();
      const idsParam = String(req.query?.ids || "").trim();

      if (isAdmin) {
        const orders = await listOrders(q);
        return res.status(200).json({ orders });
      }

      // Public lookup: either specific saved order IDs (from customer's localStorage)
      // or a specific search query (Order ID / Player ID, min 4 chars) to prevent scraping.
      if (idsParam) {
        const ids = idsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 25);
        const found = [];
        for (const id of ids) {
          const order = await getOrderById(id);
          if (order) found.push(order);
        }
        return res.status(200).json({ orders: found });
      }

      if (q.length < 4) {
        return res.status(200).json({ orders: [] });
      }

      const orders = await listOrders(q);
      return res.status(200).json({ orders });
    }

    if (req.method === "POST") {
      if (!isAdmin) {
        return res.status(401).json({ error: "Admin authorization required" });
      }
      const { order } = req.body || {};
      if (!order?.orderId) {
        return res.status(400).json({ error: "Valid order object is required" });
      }
      const saved = await upsertOrder(order);
      return res.status(200).json({ order: saved });
    }

    if (req.method === "PATCH") {
      if (!isAdmin) {
        return res.status(401).json({ error: "Admin authorization required" });
      }
      const { orderId, status } = req.body || {};
      if (!orderId || !ALLOWED_STATUSES.has(status)) {
        return res.status(400).json({ error: "Valid orderId and status are required" });
      }
      const updated = await patchOrderStatus(orderId, status);
      if (!updated) return res.status(404).json({ error: "Order not found" });
      return res.status(200).json({ order: updated });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Orders endpoint failed" });
  }
}

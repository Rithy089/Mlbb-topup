import { listOrders, patchOrderStatus, upsertOrder } from "../server/lib/orderStore.js";

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const q = req.query?.q || "";
      const orders = await listOrders(q);
      return res.status(200).json({ orders });
    }

    if (req.method === "POST") {
      const { order } = req.body || {};
      if (!order?.orderId) {
        return res.status(400).json({ error: "Valid order object is required" });
      }
      const saved = await upsertOrder(order);
      return res.status(200).json({ order: saved });
    }

    if (req.method === "PATCH") {
      const { orderId, status } = req.body || {};
      if (!orderId || !status) {
        return res.status(400).json({ error: "orderId and status are required" });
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

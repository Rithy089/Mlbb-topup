import { protectApi } from "../server/lib/apiGuard.js";
import { isAdminRequest } from "../server/lib/auth.js";
import {
  getOrderStatuses,
  listOrders,
  patchOrderStatus,
  upsertOrder,
} from "../server/lib/orderStore.js";

const ALLOWED_STATUSES = new Set(["processing", "completed", "expired"]);

async function handler(req, res) {
  try {
    const isAdmin = isAdminRequest(req);

    if (req.method === "GET") {
      const q = String(req.query?.q || "").trim();
      const idsParam = String(req.query?.ids || "").trim();

      if (isAdmin) {
        const orders = await listOrders(q);
        return res.status(200).json({ orders });
      }

      // Only exact order IDs can retrieve status. Keep customer details local.
      const ids = (idsParam ? idsParam.split(",") : [q]).map(id => id.trim().toUpperCase());
      if (ids.length > 25 || !ids.every(id => /^KH-\d{4}-[A-Z0-9]{4,16}$/.test(id))) {
        return res.status(200).json({ orders: [] });
      }
      const orders = await getOrderStatuses([...new Set(ids)]);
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
    return res.status(500).json({ error: "Orders endpoint failed" });
  }
}

export default protectApi("orders", handler);

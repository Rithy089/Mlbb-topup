import { protectApi } from "../../server/lib/apiGuard.js";
import { isDemoSimulateAllowed } from "../../server/lib/auth.js";
import { paymentProvider } from "../../server/lib/env.js";
import { checkKhqrPaySession } from "../../server/lib/khqrPay.js";
import { checkBakongTransactionByMd5 } from "../../server/lib/bakongKhqr.js";
import { getOrderById, patchOrderStatus } from "../../server/lib/orderStore.js";
import { dispatchTopupToSupplier } from "../../server/lib/supplierAdapter.js";
import { sendTelegramOrderAlert } from "../../server/lib/telegramBot.js";

/**
 * Supports 3 real-world modes on POST /api/khqr/check:
 * 1) `mode: "bakong"` (default) — 1-click on-demand Bakong MD5 check (zero polling!)
 * 2) `mode: "slip"` — Customer submits bank transfer ref/last 4 digits -> alerts Telegram Admin for $0 manual approval
 * 3) `mode: "demo"` — Explicit demo simulation when BAKONG_TOKEN is not configured
 */
async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { orderId, paymentToken, mode = "bakong", paymentRef = "" } = req.body || {};
    if (typeof orderId !== "string" || !/^KH-\d{4}-[A-Z0-9]{4,16}$/.test(orderId) ||
        !["khqrpay", "bakong", "slip", "demo"].includes(mode) ||
        typeof paymentRef !== "string" || paymentRef.length > 80 || /[\r\n`]/.test(paymentRef)) {
      return res.status(400).json({ error: "Invalid payment check" });
    }

    if (paymentProvider() === "khqrpay") {
      if (mode !== "khqrpay") {
        return res.status(403).json({ paid: false, error: "KHQR PAY verification required" });
      }
      try {
        const result = await checkKhqrPaySession(orderId, paymentToken);
        if (!result) return res.status(403).json({ paid: false, error: "Invalid payment session" });
        return res.status(200).json({ configured: true, ...result });
      } catch {
        return res.status(502).json({ paid: false, error: "Unable to verify KHQR PAY payment" });
      }
    }
    if (paymentProvider() !== "bakong" || mode === "khqrpay") {
      return res.status(503).json({ paid: false, error: "Payment provider unavailable" });
    }
    const order = await getOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (order.paymentConfirmed) {
      return res.status(403).json({ paid: false, error: "KHQR PAY verification required" });
    }
    if (order.status === "completed") {
      return res.status(200).json({
        paid: true,
        status: "completed",
        order,
        transactionRef: order.paymentRef || `PAID-${orderId}`,
      });
    }

    // Mode A: Customer submits bank transfer reference / slip for $0 Telegram admin approval
    if (mode === "slip") {
      const cleanRef = String(paymentRef || "").trim() || "CUSTOMER-CONFIRMED";
      const updated = await patchOrderStatus(orderId, "processing", {
        paymentRef: cleanRef,
      });
      const tg = await sendTelegramOrderAlert(
        updated,
        "Customer submitted payment proof. Tap Approve once verified in your bank app."
      );
      return res.status(200).json({
        paid: false,
        submitted: true,
        status: "processing",
        telegramNotified: tg.sent,
        order: updated,
      });
    }

    // Mode B: Explicit Demo Confirmation (blocked in live KHQR mode unless ALLOW_DEMO_SIMULATE=true)
    if (mode === "demo") {
      if (!isDemoSimulateAllowed()) {
        return res.status(403).json({
          paid: false,
          error: "Demo payment simulation is disabled in live KHQR mode.",
        });
      }
      const txRef = `DEMO-${orderId.replace(/[^A-Z0-9]/g, "")}`;
      const completed = await patchOrderStatus(orderId, "completed", {
        paymentRef: txRef,
      });
      await sendTelegramOrderAlert(completed, "Demo payment completed.");
      return res.status(200).json({
        paid: true,
        status: "completed",
        transactionRef: txRef,
        order: completed,
      });
    }

    // Mode C: Real 1-click Bakong Open API check_transaction_by_md5
    const targetMd5 = order.khqrMd5;
    if (!targetMd5) {
      return res.status(400).json({ error: "Missing KHQR MD5 hash for verification" });
    }

    const check = await checkBakongTransactionByMd5(targetMd5);
    if (!check.paid) {
      return res.status(200).json({
        paid: false,
        configured: check.configured,
        geoBlocked: check.geoBlocked || false,
        message: check.message || check.rawMessage || "Payment not received yet.",
        status: order.status,
      });
    }

    // Payment confirmed by Bakong! Dispatch supplier if configured, else notify Telegram admin.
    const supplier = await dispatchTopupToSupplier(order);
    const finalStatus = supplier.dispatched ? "completed" : "completed";
    const completed = await patchOrderStatus(orderId, finalStatus, {
      paymentRef: check.transactionRef || `BKG-${orderId}`,
      supplierRef: supplier.supplierRef,
    });

    await sendTelegramOrderAlert(
      completed,
      supplier.dispatched
        ? `Auto-delivered via ${supplier.mode} (${supplier.supplierRef})`
        : "REAL BAKONG KHQR PAID! Please deliver items to player ID."
    );

    return res.status(200).json({
      paid: true,
      configured: true,
      status: completed.status,
      transactionRef: completed.paymentRef,
      supplier,
      order: completed,
    });
  } catch (err) {
    return res.status(500).json({
      paid: false,
      error: "Payment check failed",
    });
  }
}

export default protectApi("check", handler);

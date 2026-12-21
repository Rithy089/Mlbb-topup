import QRCode from "qrcode";
import { formatKhr, formatUsd, STORE_CONFIG } from "../config/store";
import { paymentMethodNames } from "../data/games";
import type { KhqrPaymentSession, TopupOrder } from "../types/topup";

function triggerDownload(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a high-resolution, ready-to-scan PNG KHQR payment slip.
 */
export async function downloadKhqrSlipPng(
  session: KhqrPaymentSession,
  gameName: string,
  packageName: string,
  accountDisplay: string
): Promise<void> {
  const width = 760;
  const height = 1040;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Outer obsidian backdrop
  ctx.fillStyle = "#0B0F19";
  ctx.fillRect(0, 0, width, height);

  // White KHQR Card
  const cardX = 56;
  const cardY = 48;
  const cardW = width - 112;
  const cardH = height - 96;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Authentic Red KHQR Top Header
  ctx.fillStyle = "#E1232E";
  ctx.fillRect(cardX, cardY, cardW, 132);

  // Slanted corner notch
  ctx.beginPath();
  ctx.moveTo(cardX + cardW - 56, cardY + 132);
  ctx.lineTo(cardX + cardW, cardY + 86);
  ctx.lineTo(cardX + cardW, cardY + 132);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  // KHQR Title
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 42px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("KHQR", width / 2, cardY + 84);

  // Merchant Name + Amount
  ctx.textAlign = "left";
  ctx.fillStyle = "#475569";
  ctx.font = "700 22px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(session.merchantName, cardX + 46, cardY + 188);

  ctx.fillStyle = "#0F172A";
  ctx.font = "800 48px 'Space Grotesk', system-ui, sans-serif";
  ctx.fillText(formatUsd(session.amountUsd), cardX + 46, cardY + 248);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 24px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`≈ ${formatKhr(session.amountUsd)}`, cardX + 46, cardY + 286);

  // Dashed divider
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 36, cardY + 318);
  ctx.lineTo(cardX + cardW - 36, cardY + 318);
  ctx.stroke();
  ctx.setLineDash([]);

  // Render genuine scannable QR code onto offscreen canvas
  const qrSize = 420;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, session.qrPayload, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });

  const qrX = (width - qrSize) / 2;
  const qrY = cardY + 344;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Center KHQR USD Emblem (safe with errorCorrectionLevel 'H')
  const cx = width / 2;
  const cy = qrY + qrSize / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 31, 0, Math.PI * 2);
  ctx.fillStyle = "#E1232E";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 32px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", cx, cy + 2);

  // Order metadata footer
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 22px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`${gameName} • ${packageName}`, width / 2, cardY + 812);

  ctx.fillStyle = "#475569";
  ctx.font = "600 20px monospace";
  ctx.fillText(`ID: ${accountDisplay}  |  ${session.orderId}`, width / 2, cardY + 850);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    "Scan with ABA, ACLEDA, Wing, or any Bakong Banking App (0% Fee)",
    width / 2,
    cardY + 894
  );

  ctx.restore();

  triggerDownload(canvas.toDataURL("image/png"), `KHQR-${session.orderId}.png`);
}

/**
 * Generates a sleek downloadable PNG receipt for any order.
 */
export function downloadOrderReceiptPng(order: TopupOrder): void {
  const width = 760;
  const height = 880;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Obsidian background
  ctx.fillStyle = "#0B0F19";
  ctx.fillRect(0, 0, width, height);

  // Card
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 32);
  ctx.fillStyle = "#131C30";
  ctx.fill();
  ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#22D3EE";
  ctx.font = "800 30px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${STORE_CONFIG.storeName} ${STORE_CONFIG.storeSubtitle}`, width / 2, 118);

  // Status pill
  const statusColor =
    order.status === "completed"
      ? "#10B981"
      : order.status === "processing"
        ? "#F59E0B"
        : "#F43F5E";
  drawRoundedRect(ctx, width / 2 - 115, 142, 230, 44, 22);
  ctx.fillStyle = `${statusColor}26`;
  ctx.fill();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = statusColor;
  ctx.font = "800 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(order.paymentConfirmed && order.status === "processing" ? "PAID · PROCESSING" : order.status.toUpperCase(), width / 2, 171);

  // Amount highlight
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 50px 'Space Grotesk', system-ui, sans-serif";
  ctx.fillText(formatUsd(order.amountUsd), width / 2, 258);
  ctx.fillStyle = "#FCD34D";
  ctx.font = "600 22px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(formatKhr(order.amountUsd), width / 2, 294);

  // Divider
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.moveTo(92, 332);
  ctx.lineTo(width - 92, 332);
  ctx.stroke();

  const pmName = paymentMethodNames[order.paymentMethod];

  const rows: [string, string][] = [
    ["Order ID", order.orderId],
    ["Game", order.gameName],
    ["Package", order.packageNameEn],
    ["Player Account", order.accountDisplay],
    ...(order.verifiedNickname ? ([["Nickname", order.verifiedNickname]] as [string, string][]) : []),
    ["Payment", pmName],
    ["Date", new Date(order.createdAt).toLocaleString("en-US")],
  ];

  let y = 390;
  for (const [label, value] of rows) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(label, 96, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(value, width - 96, y);
    y += 54;
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "500 17px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    `Thank you for topping up with ${STORE_CONFIG.merchantName}`,
    width / 2,
    height - 78
  );

  triggerDownload(canvas.toDataURL("image/png"), `Receipt-${order.orderId}.png`);
}

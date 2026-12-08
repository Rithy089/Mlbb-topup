export const STORE_CONFIG = {
  /** Storefront brand name */
  storeName: "MIKU",
  storeSubtitle: "TOPUP",
  /** Merchant name shown on demo KHQR slip (live KHQR uses .env MERCHANT_NAME) */
  merchantName: "MIKU TOPUP STORE",
  merchantCity: "PHNOM PENH",
  /** Standard Cambodia e-commerce conversion rate */
  usdToKhrRate: 4100,
  /** Replace with your real Telegram support handle */
  telegramUsername: "YOUR_TELEGRAM_USERNAME",
  supportHours: "24/7",
  deliveryWindow: "10–30s",
} as const;

export function getTelegramUrl(): string {
  return `https://t.me/${STORE_CONFIG.telegramUsername}`;
}

export function usdToKhr(usd: number): number {
  return Math.round(usd * STORE_CONFIG.usdToKhrRate);
}

export function formatUsd(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

export function formatKhr(usd: number): string {
  return `${usdToKhr(usd).toLocaleString("en-US")} ៛`;
}

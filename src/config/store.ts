export const STORE_CONFIG = {
  /** Change this to your live storefront brand name */
  storeName: "KHPLAY",
  storeSubtitle: "TOPUP",
  /** Merchant name shown on Bakong KHQR slip */
  merchantName: "KHPLAY GAMING STORE",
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

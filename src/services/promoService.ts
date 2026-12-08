import type { GameSlug } from "../types/topup";

export interface PromoCodeDefinition {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSpendUsd: number;
  gameSlug?: GameSlug;
  labelEn: string;
  labelKm: string;
}

export const PROMO_CODES: PromoCodeDefinition[] = [
  {
    code: "KHPLAY5",
    type: "percent",
    value: 5,
    minSpendUsd: 0.5,
    labelEn: "5% OFF all games",
    labelKm: "បញ្ចុះតម្លៃ 5% គ្រប់ហ្គេម",
  },
  {
    code: "WELCOME",
    type: "fixed",
    value: 0.2,
    minSpendUsd: 1.0,
    labelEn: "$0.20 OFF (min $1.00)",
    labelKm: "បញ្ចុះ $0.20 (ទិញចាប់ពី $1.00)",
  },
  {
    code: "MLBB10",
    type: "percent",
    value: 10,
    minSpendUsd: 1.0,
    gameSlug: "mlbb",
    labelEn: "10% OFF Mobile Legends",
    labelKm: "បញ្ចុះតម្លៃ 10% សម្រាប់ MLBB",
  },
];

export interface PromoValidationResult {
  valid: boolean;
  promo?: PromoCodeDefinition;
  discountUsd: number;
  finalUsd: number;
  errorKey?: "promoInvalid" | "promoMinSpend" | "promoWrongGame";
}

export function applyPromoCode(
  rawCode: string,
  subtotalUsd: number,
  gameSlug: GameSlug
): PromoValidationResult {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountUsd: 0, finalUsd: subtotalUsd, errorKey: "promoInvalid" };
  }

  const found = PROMO_CODES.find((p) => p.code === normalized);
  if (!found) {
    return { valid: false, discountUsd: 0, finalUsd: subtotalUsd, errorKey: "promoInvalid" };
  }

  if (found.gameSlug && found.gameSlug !== gameSlug) {
    return {
      valid: false,
      promo: found,
      discountUsd: 0,
      finalUsd: subtotalUsd,
      errorKey: "promoWrongGame",
    };
  }

  if (subtotalUsd < found.minSpendUsd) {
    return {
      valid: false,
      promo: found,
      discountUsd: 0,
      finalUsd: subtotalUsd,
      errorKey: "promoMinSpend",
    };
  }

  const rawDiscount =
    found.type === "percent" ? (subtotalUsd * found.value) / 100 : found.value;
  const discountUsd = Number(Math.min(rawDiscount, Math.max(0, subtotalUsd - 0.1)).toFixed(2));
  const finalUsd = Number(Math.max(0.1, subtotalUsd - discountUsd).toFixed(2));

  return {
    valid: true,
    promo: found,
    discountUsd,
    finalUsd,
  };
}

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

// All promo codes disabled — storefront already offers direct low pricing
export const PROMO_CODES: PromoCodeDefinition[] = [];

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

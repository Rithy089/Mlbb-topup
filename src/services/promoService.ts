import type { GameSlug } from "../types/topup";
import { weeklyPricing, weeklyPassCount } from "../../shared/weeklyPromo.js";

export { weeklyPassCount };

export function applyPromoCode(
  rawCode: string,
  subtotalUsd: number,
  gameSlug: GameSlug,
  packageId: string
) {
  const pricing = weeklyPricing(rawCode, subtotalUsd, gameSlug, packageId);
  return { ...pricing, errorKey: pricing.valid ? undefined : "promoInvalid" as const };
}

import type { GameSlug } from "../types/topup";
import { weeklyPricing, weeklyPromo } from "../../shared/weeklyPromo.js";

export { weeklyPromo };

export function applyPromoCode(
  rawCode: string,
  subtotalUsd: number,
  gameSlug: GameSlug,
  packageId: string
) {
  const pricing = weeklyPricing(rawCode, subtotalUsd, gameSlug, packageId);
  return { ...pricing, errorKey: pricing.valid ? undefined : "promoInvalid" as const };
}

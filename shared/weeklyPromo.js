export const weeklyPromo = {
  code: "WEEKLY160",
  gameSlug: "mlbb",
  packageId: "mlbb-weekly-pass",
  priceCents: 160,
};

export function weeklyPricing(rawCode, subtotalUsd, gameSlug, packageId) {
  const subtotalCents = Math.round(subtotalUsd * 100);
  const valid = typeof rawCode === "string" &&
    rawCode.trim().toUpperCase() === weeklyPromo.code &&
    gameSlug === weeklyPromo.gameSlug &&
    packageId === weeklyPromo.packageId &&
    subtotalCents > weeklyPromo.priceCents;

  return {
    valid,
    activeCode: valid ? weeklyPromo.code : undefined,
    discountUsd: valid ? (subtotalCents - weeklyPromo.priceCents) / 100 : 0,
    finalUsd: valid ? weeklyPromo.priceCents / 100 : subtotalUsd,
  };
}

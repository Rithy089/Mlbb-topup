export const weeklyPromo = {
  code: "WEEKLY160",
  gameSlug: "mlbb",
  passCounts: new Map([
    ["mlbb-weekly-pass", 1],
    ["mlbb-weekly-x2", 2],
    ["mlbb-weekly-x3", 3],
  ]),
  priceCents: 160,
};

export function weeklyPassCount(gameSlug, packageId) {
  return gameSlug === weeklyPromo.gameSlug ? weeklyPromo.passCounts.get(packageId) ?? 0 : 0;
}

export function weeklyPricing(rawCode, subtotalUsd, gameSlug, packageId) {
  const subtotalCents = Math.round(subtotalUsd * 100);
  const promoCents = weeklyPassCount(gameSlug, packageId) * weeklyPromo.priceCents;
  const valid = typeof rawCode === "string" &&
    rawCode.trim().toUpperCase() === weeklyPromo.code &&
    promoCents > 0 && subtotalCents > promoCents;

  return {
    valid,
    activeCode: valid ? weeklyPromo.code : undefined,
    discountUsd: valid ? (subtotalCents - promoCents) / 100 : 0,
    finalUsd: valid ? promoCents / 100 : subtotalUsd,
  };
}

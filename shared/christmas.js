// Automatic shelf prices, independent of weekly pass coupon redemption.
const featured = new Map([
  ["mlbb", "mlbb-86"],
  ["pubg-mobile", "pubg-325"],
  ["honor-of-kings", "hok-240"],
  ["genshin-impact", "gi-welkin"],
  ["valorant", "val-475"],
  ["roblox", "rbx-400"],
]);

export function christmasPrice(gameSlug, packageId, priceUsd) {
  if (featured.get(gameSlug) !== packageId) return {};
  return { regularUsd: priceUsd, priceUsd: (Math.round(priceUsd * 100) - 2) / 100 };
}

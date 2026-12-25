/**
 * Authoritative Server-Side Catalog Pricing & Promo Engine
 *
 * Security guarantee: `POST /api/khqr/create` NEVER trusts `amountUsd` or
 * `discountUsd` submitted by the browser. Prices and promo discounts are
 * computed exclusively here from `gameSlug`, `packageId`, and `promoCode`.
 *
 * Kept 100% in sync with `src/data/games.ts` and `src/services/promoService.ts`
 * via automated Vitest parity assertions.
 */

export const SERVER_CATALOG_PRICING = {
  mlbb: {
    name: "Mobile Legends: Bang Bang",
    packages: {
      "mlbb-weekly-pass": {
        nameEn: "Weekly Diamond Pass",
        nameKm: "កញ្ចប់ Weekly Diamond Pass",
        priceUsd: 1.67,
      },
      "mlbb-weekly-x2": {
        nameEn: "Weekly Pass ×2",
        nameKm: "Weekly Pass ×2",
        priceUsd: 3.33,
      },
      "mlbb-weekly-x3": {
        nameEn: "Weekly Pass ×3",
        nameKm: "Weekly Pass ×3",
        priceUsd: 4.99,
      },
      "mlbb-165-weekly": {
        nameEn: "165 DM + Weekly",
        nameKm: "165 ពេជ្រ + Weekly",
        priceUsd: 4.3,
      },
      "mlbb-275-weekly": {
        nameEn: "275 DM + Weekly",
        nameKm: "275 ពេជ្រ + Weekly",
        priceUsd: 5.9,
      },
      "mlbb-twilight": {
        nameEn: "Twilight Pass",
        nameKm: "កញ្ចប់ Twilight Pass",
        priceUsd: 8.99,
      },
      "mlbb-weekly-elite": {
        nameEn: "Weekly Elite Pack",
        nameKm: "កញ្ចប់ Weekly Elite Pack",
        priceUsd: 0.95,
        hidden: true,
      },
      "mlbb-monthly-elite": {
        nameEn: "Monthly Elite Pack",
        nameKm: "កញ្ចប់ Monthly Elite Pack",
        priceUsd: 4.4,
        hidden: true,
      },
      "mlbb-55": { nameEn: "55 Diamonds", nameKm: "55 ពេជ្រ", priceUsd: 0.93 },
      "mlbb-86": { nameEn: "86 Diamonds", nameKm: "86 ពេជ្រ", priceUsd: 1.38 },
      "mlbb-165": { nameEn: "165 Diamonds", nameKm: "165 ពេជ្រ", priceUsd: 2.65 },
      "mlbb-251": { nameEn: "251 Diamonds Combo", nameKm: "កញ្ចប់ 251 ពេជ្រ", priceUsd: 3.99 },
      "mlbb-275": { nameEn: "275 Diamonds", nameKm: "275 ពេជ្រ", priceUsd: 4.25 },
      "mlbb-343": { nameEn: "343 Diamonds", nameKm: "343 ពេជ្រ", priceUsd: 5.25 },
      "mlbb-514": { nameEn: "514 Diamonds", nameKm: "514 ពេជ្រ", priceUsd: 7.7 },
      "mlbb-600": { nameEn: "600 Diamonds", nameKm: "600 ពេជ្រ", priceUsd: 8.95 },
      "mlbb-706": { nameEn: "706 Diamonds", nameKm: "706 ពេជ្រ", priceUsd: 10.25 },
      "mlbb-1050": { nameEn: "1,050 Diamonds", nameKm: "1,050 ពេជ្រ", priceUsd: 15.4 },
      "mlbb-1412": { nameEn: "1,412 Diamonds", nameKm: "1,412 ពេជ្រ", priceUsd: 20.4 },
      "mlbb-2195": { nameEn: "2,195 Diamonds", nameKm: "2,195 ពេជ្រ", priceUsd: 30.9 },
      "mlbb-3688": { nameEn: "3,688 Diamonds", nameKm: "3,688 ពេជ្រ", priceUsd: 52 },
    },
  },
  mcgg: {
    name: "Magic Chess: Go Go",
    packages: {
      "mcgg-weekly": { nameEn: "Weekly Card", nameKm: "កាតប្រចាំសប្ដាហ៍", priceUsd: 1.80 },
      "mcgg-lukas": { nameEn: "Lukas's Battle Bounty", nameKm: "រង្វាន់សមរភូមិរបស់ Lukas", priceUsd: 0.85 },
      "mcgg-battle": { nameEn: "Battle for Discounts", nameKm: "ប្រយុទ្ធដើម្បីទទួលបានការបញ្ចុះតម្លៃ", priceUsd: 0.85 },
      "mcgg-55": { nameEn: "55 Diamonds", nameKm: "55 ពេជ្រ", priceUsd: 0.85 },
      "mcgg-86": { nameEn: "86 Diamonds", nameKm: "86 ពេជ្រ", priceUsd: 1.39 },
      "mcgg-165": { nameEn: "165 Diamonds", nameKm: "165 ពេជ្រ", priceUsd: 2.75 },
      "mcgg-275": { nameEn: "275 Diamonds", nameKm: "275 ពេជ្រ", priceUsd: 4.30 },
      "mcgg-516": { nameEn: "516 Diamonds", nameKm: "516 ពេជ្រ", priceUsd: 7.85 },
      "mcgg-565": { nameEn: "565 Diamonds", nameKm: "565 ពេជ្រ", priceUsd: 8.50 },
      "mcgg-706": { nameEn: "706 Diamonds", nameKm: "706 ពេជ្រ", priceUsd: 10.19 },
      "mcgg-2195": { nameEn: "2,195 Diamonds", nameKm: "2,195 ពេជ្រ", priceUsd: 32.50 },
      "mcgg-3688": { nameEn: "3,688 Diamonds", nameKm: "3,688 ពេជ្រ", priceUsd: 53.00 },
      "mcgg-5532": { nameEn: "5,532 Diamonds", nameKm: "5,532 ពេជ្រ", priceUsd: 78.00 },
      "mcgg-9288": { nameEn: "9,288 Diamonds", nameKm: "9,288 ពេជ្រ", priceUsd: 131.00 },
    },
  },
  "free-fire": {
    name: "Free Fire",
    packages: {
      "ff-weekly": {
        nameEn: "Weekly Membership",
        nameKm: "កញ្ចប់ Weekly Membership",
        priceUsd: 1.75,
      },
      "ff-monthly": {
        nameEn: "Monthly Membership",
        nameKm: "កញ្ចប់ Monthly Membership",
        priceUsd: 8.5,
      },
      "ff-100": { nameEn: "100 Diamonds", nameKm: "100 ពេជ្រ", priceUsd: 0.99 },
      "ff-310": { nameEn: "310 Diamonds", nameKm: "310 ពេជ្រ", priceUsd: 2.95 },
      "ff-520": { nameEn: "520 Diamonds", nameKm: "520 ពេជ្រ", priceUsd: 4.85 },
      "ff-1060": { nameEn: "1,060 Diamonds", nameKm: "1,060 ពេជ្រ", priceUsd: 9.6 },
      "ff-2180": { nameEn: "2,180 Diamonds", nameKm: "2,180 ពេជ្រ", priceUsd: 19.2 },
      "ff-5600": { nameEn: "5,600 Diamonds", nameKm: "5,600 ពេជ្រ", priceUsd: 47.5 },
    },
  },
  "pubg-mobile": {
    name: "PUBG Mobile",
    packages: {
      "pubg-60": { nameEn: "60 UC", nameKm: "60 UC", priceUsd: 0.99 },
      "pubg-325": { nameEn: "325 UC", nameKm: "325 UC", priceUsd: 4.75 },
      "pubg-660": { nameEn: "660 UC", nameKm: "660 UC", priceUsd: 9.5 },
      "pubg-1800": { nameEn: "1,800 UC", nameKm: "1,800 UC", priceUsd: 23 },
      "pubg-3850": { nameEn: "3,850 UC", nameKm: "3,850 UC", priceUsd: 47 },
      "pubg-8100": { nameEn: "8,100 UC", nameKm: "8,100 UC", priceUsd: 93 },
      "pubg-prime-1m": { nameEn: "Prime (1 Month)", nameKm: "Prime (1 ខែ)", priceUsd: 0.99 },
      "pubg-prime-6m": { nameEn: "Prime (6 Months)", nameKm: "Prime (6 ខែ)", priceUsd: 5.99 },
      "pubg-prime-12m": { nameEn: "Prime (12 Months)", nameKm: "Prime (12 ខែ)", priceUsd: 11.99 },
      "pubg-prime-plus-1m": { nameEn: "Prime Plus (1 Month)", nameKm: "Prime Plus (1 ខែ)", priceUsd: 9.5 },
      "pubg-prime-plus-6m": { nameEn: "Prime Plus (6 Months)", nameKm: "Prime Plus (6 ខែ)", priceUsd: 55.55 },
      "pubg-prime-plus-12m": { nameEn: "Prime Plus (12 Months)", nameKm: "Prime Plus (12 ខែ)", priceUsd: 110 },
      "pubg-elite-50": { nameEn: "Elite Pass Lv1–50", nameKm: "Elite Pass កម្រិត 1–50", priceUsd: 5.5 },
      "pubg-elite-100": { nameEn: "Elite Pass Lv1–100", nameKm: "Elite Pass កម្រិត 1–100", priceUsd: 10.5 },
      "pubg-elite-plus-100": { nameEn: "Elite Pass Plus Lv1–100", nameKm: "Elite Pass Plus កម្រិត 1–100", priceUsd: 28.5 },
      "pubg-first-purchase": { nameEn: "First Purchase Pack", nameKm: "កញ្ចប់ទិញលើកដំបូង", priceUsd: 0.99 },
      "pubg-firearm": { nameEn: "Upgradable Firearm Materials Pack", nameKm: "កញ្ចប់សម្ភារៈដំឡើងកម្រិតអាវុធ", priceUsd: 2.89 },
      "pubg-mythic": { nameEn: "Mythic Emblem Pack", nameKm: "កញ្ចប់ Mythic Emblem", priceUsd: 4.7 },
      "pubg-weekly-mythic": { nameEn: "Weekly Mythic Emblem Value Pack", nameKm: "កញ្ចប់ Mythic Emblem ប្រចាំសប្ដាហ៍", priceUsd: 3.59 },
      "pubg-weekly-2": { nameEn: "Weekly Deal Pack 2", nameKm: "កញ្ចប់ប្រចាំសប្ដាហ៍ 2", priceUsd: 2.99 },
      "pubg-weekly-1": { nameEn: "Weekly Deal Pack 1", nameKm: "កញ្ចប់ប្រចាំសប្ដាហ៍ 1", priceUsd: 1.05 },
    },
  },
  "honor-of-kings": {
    name: "Honor of Kings",
    packages: {
      "hok-weekly": {
        nameEn: "Weekly Card",
        nameKm: "កាត Weekly Card",
        priceUsd: 0.99,
      },
      "hok-weekly-plus": {
        nameEn: "Weekly Card Plus",
        nameKm: "កាត Weekly Card Plus",
        priceUsd: 2.95,
      },
      "hok-16": { nameEn: "16 Tokens", nameKm: "16 Tokens", priceUsd: 0.25 },
      "hok-80": { nameEn: "80 Tokens", nameKm: "80 Tokens", priceUsd: 0.99 },
      "hok-240": { nameEn: "240 Tokens", nameKm: "240 Tokens", priceUsd: 2.95 },
      "hok-400": { nameEn: "400 Tokens", nameKm: "400 Tokens", priceUsd: 4.9 },
      "hok-560": { nameEn: "560 Tokens", nameKm: "560 Tokens", priceUsd: 6.8 },
      "hok-830": { nameEn: "830 Tokens", nameKm: "830 Tokens", priceUsd: 9.95 },
      "hok-1245": { nameEn: "1,245 Tokens", nameKm: "1,245 Tokens", priceUsd: 14.85 },
    },
  },
  "genshin-impact": {
    name: "Genshin Impact",
    packages: {
      "gi-welkin": {
        nameEn: "Blessing of the Welkin Moon",
        nameKm: "កញ្ចប់ Welkin Moon (៣០ ថ្ងៃ)",
        priceUsd: 4.5,
      },
      "gi-60": {
        nameEn: "60 Genesis Crystals",
        nameKm: "60 Genesis Crystals",
        priceUsd: 0.95,
      },
      "gi-300": {
        nameEn: "300 Genesis Crystals",
        nameKm: "300 Genesis Crystals",
        priceUsd: 4.5,
      },
      "gi-980": {
        nameEn: "980 Genesis Crystals",
        nameKm: "980 Genesis Crystals",
        priceUsd: 13.5,
      },
      "gi-1980": {
        nameEn: "1,980 Genesis Crystals",
        nameKm: "1,980 Genesis Crystals",
        priceUsd: 26.9,
      },
      "gi-3280": {
        nameEn: "3,280 Genesis Crystals",
        nameKm: "3,280 Genesis Crystals",
        priceUsd: 43.9,
      },
      "gi-6480": {
        nameEn: "6,480 Genesis Crystals",
        nameKm: "6,480 Genesis Crystals",
        priceUsd: 86.5,
      },
    },
  },
  valorant: {
    name: "Valorant",
    packages: {
      "val-475": { nameEn: "475 VP", nameKm: "475 VP", priceUsd: 4.95 },
      "val-1000": { nameEn: "1,000 VP", nameKm: "1,000 VP", priceUsd: 9.85 },
      "val-2050": { nameEn: "2,050 VP", nameKm: "2,050 VP", priceUsd: 19.50 },
      "val-3650": { nameEn: "3,650 VP", nameKm: "3,650 VP", priceUsd: 34.30 },
      "val-5350": { nameEn: "5,350 VP", nameKm: "5,350 VP", priceUsd: 49.50 },
      "val-11000": { nameEn: "11,000 VP", nameKm: "11,000 VP", priceUsd: 98.00 },
    },
  },
  roblox: {
    name: "Roblox",
    packages: {
      "rbx-80": { nameEn: "80 Robux", nameKm: "80 Robux", priceUsd: 0.79 },
      "rbx-100": { nameEn: "100 Robux", nameKm: "100 Robux", priceUsd: 0.89 },
      "rbx-200": { nameEn: "200 Robux", nameKm: "200 Robux", priceUsd: 1.79 },
      "rbx-300": { nameEn: "300 Robux", nameKm: "300 Robux", priceUsd: 2.49 },
      "rbx-400": { nameEn: "400 Robux", nameKm: "400 Robux", priceUsd: 3.49 },
      "rbx-500": { nameEn: "500 Robux", nameKm: "500 Robux", priceUsd: 4.49 },
      "rbx-600": { nameEn: "600 Robux", nameKm: "600 Robux", priceUsd: 5.49 },
      "rbx-700": { nameEn: "700 Robux", nameKm: "700 Robux", priceUsd: 6.49 },
      "rbx-800": { nameEn: "800 Robux", nameKm: "800 Robux", priceUsd: 7.49 },
      "rbx-900": { nameEn: "900 Robux", nameKm: "900 Robux", priceUsd: 7.99 },
      "rbx-1000": { nameEn: "1,000 Robux", nameKm: "1,000 Robux", priceUsd: 8.99 },
      "rbx-2000": { nameEn: "2,000 Robux", nameKm: "2,000 Robux", priceUsd: 16.99 },
      "rbx-3000": { nameEn: "3,000 Robux", nameKm: "3,000 Robux", priceUsd: 24.99 },
      "rbx-4000": { nameEn: "4,000 Robux", nameKm: "4,000 Robux", priceUsd: 34.99 },
    },
  },
};

// All promo codes disabled — storefront already uses direct low pricing
export const SERVER_PROMO_CODES = {};

/**
 * Resolves the authoritative USD price & promo discount strictly on the server.
 */
export function resolveAuthoritativePrice({ gameSlug, packageId, promoCode }) {
  const game = Object.hasOwn(SERVER_CATALOG_PRICING, gameSlug) && SERVER_CATALOG_PRICING[gameSlug];
  if (!game) {
    return { ok: false, error: `Unknown game: ${gameSlug}` };
  }

  const pkg = Object.hasOwn(game.packages, packageId) && game.packages[packageId];
  if (!pkg) {
    return { ok: false, error: `Unknown package '${packageId}' for game '${gameSlug}'` };
  }
  if (pkg.hidden) {
    return { ok: false, error: `Package '${packageId}' is currently unavailable` };
  }

  const subtotalUsd = Number(pkg.priceUsd.toFixed(2));
  let discountUsd = 0;
  let appliedPromoCode;

  const normalizedPromo = String(promoCode || "").trim().toUpperCase();
  if (normalizedPromo) {
    const promo = SERVER_PROMO_CODES[normalizedPromo];
    if (
      promo &&
      (!promo.gameSlug || promo.gameSlug === gameSlug) &&
      subtotalUsd >= promo.minSpendUsd
    ) {
      const rawDiscount =
        promo.type === "percent" ? (subtotalUsd * promo.value) / 100 : promo.value;
      discountUsd = Number(Math.min(rawDiscount, Math.max(0, subtotalUsd - 0.1)).toFixed(2));
      appliedPromoCode = promo.code;
    }
  }

  const finalUsd = Number(Math.max(0.1, subtotalUsd - discountUsd).toFixed(2));

  return {
    ok: true,
    gameName: game.name,
    packageNameEn: pkg.nameEn,
    packageNameKm: pkg.nameKm,
    subtotalUsd,
    discountUsd,
    finalUsd,
    promoCode: appliedPromoCode,
  };
}

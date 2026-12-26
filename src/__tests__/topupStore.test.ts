import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMES_CATALOG, getGameBySlug, PAYMENT_METHODS, paymentMethodNames } from "../data/games";
import { formatUsd, STORE_CONFIG, usdToKhr } from "../config/store";
import { en } from "../i18n/en";
import { km } from "../i18n/km";
import {
  formatAccountDisplay,
  validateAccountInputs,
  verifyGameAccount,
  numericAccountInput,
} from "../services/gameVerificationService";
import { applyPromoCode } from "../services/promoService";
import {
  confirmDemoPayment,
  createKhqrPaymentSession,
  verifyKhqrPaymentOnDemand,
} from "../services/paymentService";
import {
  getOrders,
  saveOrder,
  searchOrders,
  syncOrdersWithBackend,
  updateOrderStatus,
} from "../services/orderService";
import {
  DEMO_ACCOUNT_PRESETS,
  getSavedAccounts,
  saveRecentAccount,
} from "../services/savedAccountService";

function installMockWindow() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: mockLocalStorage,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    },
  });
}

describe("Cambodia Games Catalog, Pricing & Cover Assets", () => {
  it("contains all 8 required Cambodia popular games", () => {
    const slugs = GAMES_CATALOG.map((g) => g.slug);
    expect(slugs).toEqual([
      "mlbb",
      "mcgg",
      "free-fire",
      "pubg-mobile",
      "honor-of-kings",
      "genshin-impact",
      "valorant",
      "roblox",
    ]);
  });

  it("keeps package translations free of replacement characters", () => {
    for (const game of GAMES_CATALOG) {
      for (const pack of game.packages) {
        expect(pack.nameKm, pack.id).not.toMatch(/\?{2,}|\uFFFD/);
      }
    }
  });

  it("keeps Free Fire Monthly at $8.50 and matches the other nine MoonMLBB offers", () => {
    const packs = getGameBySlug("free-fire")!.packages;
    expect(Object.fromEntries(packs.map(p => [p.id, p.priceUsd]))).toEqual({
      "ff-weekly-lite": 0.35,
      "ff-weekly": 1.59,
      "ff-monthly": 8.50,
      "ff-25": 0.26,
      "ff-100": 0.95,
      "ff-310": 2.85,
      "ff-520": 4.69,
      "ff-1060": 9.20,
      "ff-2180": 18.29,
      "ff-5600": 45.99,
    });
  });

  it("prices Genshin by delivered total without adding another crystal bonus", () => {
    const packs = getGameBySlug("genshin-impact")!.packages;
    expect(packs).toHaveLength(23);
    expect(Object.fromEntries(packs.map(p => [p.id, p.priceUsd]))).toMatchObject({
      "gi-welkin": 4.35,
      "gi-total-60": 0.89,
      "gi-total-300": 3.82,
      "gi-total-330": 4.39,
      "gi-total-1090": 11.99,
      "gi-total-3880": 41.99,
      "gi-total-8080": 79.99,
    });
    expect(packs.filter(p => p.category === "currency").every(p => !p.bonusEn && !p.bonusKm)).toBe(true);
  });

  it("keeps Magic Chess prices, artwork and server IDs together", () => {
    const game = getGameBySlug("mcgg")!;
    expect(game.fields.map(field => field.key)).toEqual(["userId", "zoneId"]);
    expect(game.packages.map(pkg => pkg.priceUsd)).toEqual([
      1.80, 0.85, 0.85, 0.85, 1.39, 2.75, 4.30, 7.85, 8.50, 10.19, 32.50, 53, 78, 131,
    ]);
    for (const pkg of game.packages) {
      expect(fs.existsSync(path.join("public", pkg.image!))).toBe(true);
    }
    const shortId = { userId: "30794", zoneId: "1001", server: "" };
    expect(validateAccountInputs("mcgg", shortId).valid).toBe(true);
    expect(validateAccountInputs("mlbb", shortId).valid).toBe(false);
    expect(numericAccountInput("mcgg", "userId", "30794 (1001)")).toEqual({ userId: "30794", zoneId: "1001" });
    const account = { userId: "12345678", zoneId: "12345", server: "" };
    expect(formatAccountDisplay("mcgg", account)).toBe("12345678 (12345)");
    expect(validateAccountInputs("mcgg", { ...account, zoneId: "" }).valid).toBe(false);
  });

  it("lists Cambodian Valorant packages at the agreed USD prices", () => {
    const game = getGameBySlug("valorant")!;
    expect(game.region?.code).toBe("kh");
    expect(game.packages.map(pkg => pkg.priceUsd)).toEqual([4.95, 9.85, 19.50, 34.30, 49.50, 98]);
  });

  it("includes MLBB Weekly Diamond Pass, Twilight Pass & updated Diamond tiers", () => {
    const mlbb = getGameBySlug("mlbb");
    expect(mlbb).toBeDefined();
    expect(mlbb?.fields.map((f) => f.key)).toEqual(["userId", "zoneId"]);
    const names = mlbb?.packages.map((p) => p.nameEn) ?? [];
    expect(names).toContain("Weekly Diamond Pass");
    expect(names).toContain("Weekly Pass ×2");
    expect(names).toContain("Weekly Pass ×3");
    expect(names).toContain("165 DM + Weekly");
    expect(names).toContain("275 DM + Weekly");
    expect(names).toContain("Twilight Pass");
    expect(names).not.toContain("Starlight Card");
    expect(names).toContain("55 Diamonds");
    expect(names).toContain("86 Diamonds");
    expect(names).toContain("165 Diamonds");
    expect(names).toContain("251 Diamonds Combo");
    expect(names).toContain("275 Diamonds");
    const specials = mlbb?.packages.filter((p) => p.category === "special") ?? [];
    expect(specials.map((p) => p.id)).toEqual([
      "mlbb-weekly-x2",
      "mlbb-weekly-x3",
      "mlbb-251",
      "mlbb-165-weekly",
      "mlbb-275-weekly",
    ]);
    expect(names).toContain("343 Diamonds");
    expect(names).toContain("600 Diamonds");
    expect(names).toContain("706 Diamonds");
    expect(names).toContain("1,050 Diamonds");
    expect(names).toContain("1,412 Diamonds");
    expect(names).toContain("3,688 Diamonds");
  });

  it("keeps storefront prices in USD in both languages", () => {
    for (const dictionary of [en, km]) {
      expect(Object.values(dictionary).join(" ")).not.toMatch(/៛|KHR|រៀល/);
      expect(dictionary.step2Subtitle).toContain("$");
    }
  });

  it("converts USD to KHR accurately at 1 USD = 4,100 KHR", () => {
    expect(STORE_CONFIG.usdToKhrRate).toBe(4100);
    expect(usdToKhr(1)).toBe(4100);
    expect(usdToKhr(1.65)).toBe(6765);
    expect(formatUsd(1.65)).toBe("$1.65");
  });

  it("offers only Bakong KHQR at checkout while preserving older receipt labels", () => {
    expect(PAYMENT_METHODS).toEqual([
      expect.objectContaining({ id: "khqr", name: "Bakong KHQR", feeLabelEn: "0% Fee" }),
    ]);
    expect(paymentMethodNames.aba).toBe("ABA Pay");
    expect(paymentMethodNames.acleda).toBe("ACLEDA Mobile");
    expect(paymentMethodNames.wing).toBe("Wing Bank");
  });

  it("has real WebP game logos, payment logos, and package icons on disk", () => {
    const expectedAssets = [
      "vercel.json",
      "public/images/brand/logo-miku-khmer.webp",
      "public/images/games/mcgg.webp",
      "public/images/games/mlbb.webp",
      "public/images/games/kh.webp",
      "public/images/games/free-fire.webp",
      "public/images/games/pubg-mobile.webp",
      "public/images/games/honor-of-kings.webp",
      "public/images/games/genshin-impact.webp",
      "public/images/games/valorant-logo.webp",
      "public/images/games/roblox.webp",
      "public/images/payments/khqr.webp",
      "public/images/payments/bakong.webp",
      "public/images/payments/aba.webp",
      "public/images/payments/acleda.webp",
      "public/images/payments/wing.webp",
      "public/images/packages/mlbb-weekly-pass.webp",
      "public/images/packages/mlbb-weekly-x2.webp",
      "public/images/packages/mlbb-weekly-x3.webp",
      "public/images/packages/mlbb-165-weekly.webp",
      "public/images/packages/mlbb-275-weekly.webp",
      "public/images/packages/mlbb-weekly-elite.webp",
      "public/images/packages/mlbb-monthly-elite.webp",
      "public/images/packages/mlbb-251.webp",
      "public/images/packages/mlbb-starlight.webp",
      "public/images/packages/mlbb-twilight.webp",
      "public/images/packages/mlbb-diamond-sm.webp",
      "public/images/packages/mlbb-diamond-md.webp",
      "public/images/packages/mlbb-diamond-lg.webp",
      "public/images/packages/mlbb-diamond-xl.webp",
      "public/images/packages/ff-weekly.webp",
      "public/images/packages/ff-monthly.webp",
      "public/images/packages/ff-diamond.webp",
      "public/images/packages/pubg-uc-sm.webp",
      "public/images/packages/pubg-uc-md.webp",
      "public/images/packages/pubg-uc.webp",
      "public/images/packages/pubg-uc-lg.webp",
      "public/images/packages/pubg-uc-mega.webp",
      "public/images/packages/hok-token.webp",
      "public/images/packages/welkin-moon.webp",
      "public/images/packages/genesis-crystal.webp",
      "public/images/packages/valorant-vp.webp",
      "public/images/packages/robux-gold.webp",
    ];
    for (const rel of expectedAssets) {
      const fullPath = path.resolve(process.cwd(), rel);
      expect(fs.existsSync(fullPath), `Missing asset: ${rel}`).toBe(true);
      const stat = fs.statSync(fullPath);
      expect(stat.size, `Empty asset: ${rel}`).toBeGreaterThan(80);
    }

    // Ensure every single image under public/images is .webp for fastest load times
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
      });
    const allImages = walk(path.resolve(process.cwd(), "public/images"));
    expect(allImages.length).toBeGreaterThanOrEqual(33);
    for (const imgPath of allImages) {
      expect(imgPath.endsWith(".webp"), `Non-WebP image found: ${imgPath}`).toBe(true);
    }
  });
});

describe("Bilingual EN / Khmer Localization (i18n)", () => {
  it("has 100% key parity between EN and KM with zero empty strings", () => {
    const enKeys = Object.keys(en).sort();
    const kmKeys = Object.keys(km).sort();
    expect(kmKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const k = key as keyof typeof en;
      expect(en[k].trim().length, `Empty EN key: ${key}`).toBeGreaterThan(0);
      expect(km[k].trim().length, `Empty KM key: ${key}`).toBeGreaterThan(0);
    }
  });

  it("uses real Khmer Unicode script across translated UI labels", () => {
    const khmerRegex = /[\u1780-\u17FF]/;
    expect(khmerRegex.test(km.buyNow)).toBe(true);
    expect(khmerRegex.test(km.trackOrder)).toBe(true);
    expect(khmerRegex.test(km.step1Title)).toBe(true);
    expect(khmerRegex.test(km.khqrScanPrompt)).toBe(true);
    expect(khmerRegex.test(km.receiptSuccessTitle)).toBe(true);
  });
});

describe("Account validation and verification", () => {
  beforeEach(() => {
    installMockWindow();
    vi.stubEnv("VITE_DEMO_ONLY", "false");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("validates MLBB User ID and Zone ID formats strictly", () => {
    expect(
      validateAccountInputs("mlbb", { userId: "184920341", zoneId: "2514", server: "" }).valid
    ).toBe(true);
    expect(
      validateAccountInputs("mlbb", { userId: "123", zoneId: "2514", server: "" }).errorKey
    ).toBe("errMlbbUserId");
    expect(
      validateAccountInputs("mlbb", { userId: "184920341", zoneId: "12", server: "" }).errorKey
    ).toBe("errMlbbZoneId");
  });

  it("validates Genshin Impact UID, Valorant Riot ID, and Roblox username", () => {
    expect(
      validateAccountInputs("genshin-impact", { userId: "812345678", zoneId: "", server: "Asia" })
        .valid
    ).toBe(true);
    expect(
      validateAccountInputs("genshin-impact", { userId: "12345", zoneId: "", server: "Asia" })
        .errorKey
    ).toBe("errGenshinUid");

    expect(
      validateAccountInputs("valorant", { userId: "Rithy#KH01", zoneId: "", server: "" }).valid
    ).toBe(true);
    expect(
      validateAccountInputs("valorant", { userId: "RithyNoTag", zoneId: "", server: "" }).errorKey
    ).toBe("errRiotId");

    expect(
      validateAccountInputs("roblox", { userId: "DaraGamerKH", zoneId: "", server: "" }).valid
    ).toBe(true);
    expect(
      validateAccountInputs("roblox", { userId: "a", zoneId: "", server: "" }).errorKey
    ).toBe("errRobloxUsername");
  });

  it("handles Khmer and full-width pasted account pairs without joining the numbers", () => {
    for (const game of ["mlbb", "mcgg"] as const) {
      expect(numericAccountInput(game, "userId", "១២៣៤៥៦៧៨ （２５１４）"))
        .toEqual({ userId: "12345678", zoneId: "2514" });
    }
  });

  it("accepts long IDs and spaced Riot names and rejects mismatched servers", () => {
    const values = { userId: "1234567890123456789", zoneId: "", server: "" };
    expect(validateAccountInputs("honor-of-kings", values).valid).toBe(true);
    expect(validateAccountInputs("valorant", { ...values, userId: "Miku KH#123" }).valid).toBe(true);
    const asia = { ...values, userId: "1801234567", server: "Asia" };
    expect(validateAccountInputs("genshin-impact", asia).valid).toBe(true);
    expect(validateAccountInputs("genshin-impact", { ...asia, server: "Europe" }).errorKey)
      .toBe("errGenshinServer");
  });

  it("validates every built-in Demo ID preset across all 7 games", () => {
    for (const game of GAMES_CATALOG) {
      const preset = DEMO_ACCOUNT_PRESETS[game.slug];
      const result = validateAccountInputs(game.slug, preset);
      expect(result.valid, `Demo preset invalid for ${game.slug}`).toBe(true);
    }
  });

  it("shows live nicknames and distinguishes incorrect zones from service errors", async () => {
    const lookup = vi.fn()
      .mockResolvedValueOnce(Response.json({ valid: true, verified: true, nickname: "Dara", source: "g2bulk" }))
      .mockResolvedValueOnce(Response.json({ valid: false, verified: false, errorKey: "playerNotFound" }))
      .mockResolvedValueOnce(Response.json({ valid: true, verified: true, nickname: "Fake", source: "demo-fallback" }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", lookup);
    const check = () => verifyGameAccount("mlbb", DEMO_ACCOUNT_PRESETS.mlbb);
    expect(await check()).toMatchObject({ verified: true, nickname: "Dara" });
    expect(lookup).toHaveBeenCalledWith("/api/verify-player", expect.objectContaining({ method: "POST" }));
    for (const errorKey of ["mlbbPlayerNotFound", "lookupUnavailable", "lookupUnavailable", "tooManyRequests"]) {
      expect(await check()).toMatchObject({ verified: false, errorKey });
    }
  });

  it("keeps simulated nicknames in the explicit demo build", async () => {
    vi.stubEnv("VITE_DEMO_ONLY", "true");
    const mlbbValues = DEMO_ACCOUNT_PRESETS.mlbb;
    expect(formatAccountDisplay("mlbb", mlbbValues)).toBe("184920341 (2514)");

    const verified = await verifyGameAccount("mlbb", mlbbValues);
    expect(verified.valid).toBe(true);
    expect(verified.verified).toBe(true);
    expect(verified.nickname).toBeTruthy();

    const valVerified = await verifyGameAccount("valorant", DEMO_ACCOUNT_PRESETS.valorant);
    expect(valVerified.verified).toBe(true);
    expect(valVerified.nickname).toBe("Rithy");
  });
});

describe("Promo code discounts", () => {
  it("charges $1.60 per MLBB weekly pass and never increases a lower price", () => {
    expect(applyPromoCode(" Bobby160 ", 1.67, "mlbb", "mlbb-weekly-pass"))
      .toMatchObject({ valid: true, finalUsd: 1.60, discountUsd: 0.07, activeCode: "bobby160" });
    expect(applyPromoCode("bobby160", 3.33, "mlbb", "mlbb-weekly-x2"))
      .toMatchObject({ valid: true, finalUsd: 3.20, discountUsd: 0.13 });
    expect(applyPromoCode("bobby160", 4.99, "mlbb", "mlbb-weekly-x3"))
      .toMatchObject({ valid: true, finalUsd: 4.80, discountUsd: 0.19 });
    expect(applyPromoCode("bobby160", 1.55, "mlbb", "mlbb-weekly-pass").finalUsd).toBe(1.55);
    expect(applyPromoCode("bobby160", 1.80, "mcgg", "mcgg-weekly").valid).toBe(false);
  });

  it("keeps old codes disabled", () => {
    for (const code of ["WEEKLY160", "MIKU5", "WELCOME", "MLBB10"]) {
      const res = applyPromoCode(code, 10, "mlbb", "mlbb-weekly-pass");
      expect(res.valid).toBe(false);
      expect(res.discountUsd).toBe(0);
      expect(res.finalUsd).toBe(10);
      expect(res.errorKey).toBe("promoInvalid");
    }
  });
});

describe("KHQR Payment Session, Scannable QR & Order Tracking", () => {
  beforeEach(() => {
    installMockWindow();
  });

  it("requires agreement before generating a demo QR or calling the payment API", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    try {
      for (const origin of ["", "https://test.invalid"]) {
        Object.defineProperty(window, "location", { value: { origin }, configurable: true });
        await expect(createKhqrPaymentSession({
          termsAccepted: false, gameSlug: "mlbb", packageId: "mlbb-55",
          accountDisplay: "123456 (1234)", amountUsd: 0.93, paymentMethod: "khqr",
        })).rejects.toThrow(/terms/i);
      }
      expect(request).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("never substitutes a demo QR or receipt when the live backend rejects a request", async () => {
    Object.defineProperty(window, "location", { value: { origin: "https://test.invalid" } });
    vi.stubEnv("VITE_DEMO_ONLY", "false");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 502 })));
    try {
      await expect(createKhqrPaymentSession({
        termsAccepted: true,
        gameSlug: "mlbb", packageId: "mlbb-55", accountDisplay: "123456 (1234)",
        amountUsd: 0.93, paymentMethod: "khqr",
      })).rejects.toThrow("Payment unavailable");
      expect((await confirmDemoPayment("KH-TEST")).paid).toBe(false);
      expect((await verifyKhqrPaymentOnDemand("KH-TEST", "test-token")).paid).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("keeps account searches on-device while updating local receipts from public statuses", async () => {
    Object.defineProperty(window, "location", { value: { origin: "https://test.invalid" } });
    const orderId = "KH-2026-ABCD1234";
    const order = { ...getOrders()[0], orderId, status: "processing" as const, paymentConfirmed: true };
    saveOrder(order);
    const fetchMock = vi.fn(async () => Response.json({ orders: [{ orderId, status: "completed" }] }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const results = await syncOrdersWithBackend(order.playerIdRaw);
      expect(fetchMock).toHaveBeenCalledWith("/api/orders?ids=" + orderId, expect.anything());
      expect(results.find(o => o.orderId === orderId)).toMatchObject({
        accountDisplay: order.accountDisplay, status: "completed",
      });
      expect(searchOrders(orderId)[0].status).toBe("completed");
      await syncOrdersWithBackend("99999999");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("creates a valid KHQR session with scannable PNG QR data URL", async () => {
    const session = await createKhqrPaymentSession({
      termsAccepted: true,
      gameSlug: "mlbb",
      packageId: "mlbb-weekly-pass",
      accountDisplay: "184920341 (2514)",
      amountUsd: 1.65,
      paymentMethod: "khqr",
    });

    expect(session.orderId).toMatch(/^KH-\d{4}-[A-Z0-9]{6}$/);
    expect(session.amountUsd).toBe(1.65);
    expect(session.amountKhr).toBe(6765);
    expect(session.ttlSeconds).toBe(300);

    const qrDataUrl = await QRCode.toDataURL(session.qrPayload, {
      errorCorrectionLevel: "H",
    });
    expect(qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const confirm = await confirmDemoPayment(session.orderId);
    expect(confirm.paid).toBe(true);
    expect(confirm.transactionRef).toContain("BKG-");
  });

  it("pre-seeds sample order, persists new orders, updates status, and searches by ID", () => {
    const initial = getOrders();
    expect(initial.length).toBe(1);
    expect(initial[0].orderId).toBe("KH-2026-ML88");

    saveOrder({
      orderId: "KH-2026-TEST01",
      gameSlug: "valorant",
      gameName: "Valorant",
      packageId: "val-1000",
      packageNameEn: "1,000 VP",
      packageNameKm: "1,000 VP",
      accountDisplay: "Rithy#KH01",
      playerIdRaw: "Rithy#KH01",
      verifiedNickname: "Rithy",
      paymentMethod: "aba",
      amountUsd: 9.2,
      amountKhr: usdToKhr(9.2),
      status: "processing",
      createdAt: new Date().toISOString(),
    });

    expect(searchOrders("TEST01")).toHaveLength(1);
    expect(searchOrders("Rithy#KH01")[0].status).toBe("processing");

    updateOrderStatus("KH-2026-TEST01", "completed");
    expect(searchOrders("TEST01")[0].status).toBe("completed");
  });

  it("persists and deduplicates recent player accounts per game", () => {
    saveRecentAccount("mlbb", DEMO_ACCOUNT_PRESETS.mlbb, "184920341 (2514)", "Rithy_KH");
    saveRecentAccount("mlbb", DEMO_ACCOUNT_PRESETS.mlbb, "184920341 (2514)", "Rithy_KH");
    const saved = getSavedAccounts("mlbb");
    expect(saved).toHaveLength(1);
    expect(saved[0].nickname).toBe("Rithy_KH");
  });
});

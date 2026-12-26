import { describe, expect, it, vi } from "vitest";
import { BakongKHQR } from "bakong-khqr";
import { createDynamicKhqr } from "../lib/bakongKhqr.js";
import { resolveAuthoritativePrice, SERVER_CATALOG_PRICING } from "../lib/catalogPricing.js";
import { resolvePlayerNickname } from "../lib/playerLookup.js";
import { getBackendCapabilities } from "../lib/env.js";
import { parseAbaAlertText } from "../../api/payments/aba-alert.js";
import createKhqrHandler from "../../api/khqr/create.js";
import checkKhqrHandler from "../../api/khqr/check.js";
import ordersHandler from "../../api/orders.js";
import telegramWebhookHandler from "../../api/telegram/webhook.js";
import { AVAILABLE_GAMES, GAMES_CATALOG } from "../../src/data/games.ts";

// These tests exercise the built-in SDK, even on a developer's live checkout.
vi.stubEnv("PAYMENT_PROVIDER", "bakong");
vi.stubEnv("SUPABASE_URL", "");
vi.stubEnv("TELEGRAM_BOT_TOKEN", "");

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("Real Backend Modules (Bakong KHQR & Player Lookup)", () => {
  it("generates an official EMVCo-compliant Bakong KHQR string & MD5 hash", () => {
    const khqr = createDynamicKhqr({
      orderId: "KH-2026-REAL01",
      amountUsd: 1.65,
      currency: "USD",
    });

    expect(khqr.orderId).toBe("KH-2026-REAL01");
    expect(khqr.amountUsd).toBe(1.65);
    expect(khqr.amountKhr).toBe(6765);
    expect(khqr.md5).toMatch(/^[a-f0-9]{32}$/i);

    const verified = BakongKHQR.verify(khqr.qrPayload);
    expect(verified.isValid).toBe(true);
  });

  it("generates an official EMVCo-compliant ABA Merchant KHQR (Tag 30) when BAKONG_MERCHANT_ID is set", () => {
    const prevAcc = process.env.BAKONG_ACCOUNT_ID;
    const prevMid = process.env.BAKONG_MERCHANT_ID;
    const prevBank = process.env.BAKONG_ACQUIRING_BANK;
    const prevCur = process.env.KHQR_CURRENCY;

    process.env.BAKONG_ACCOUNT_ID = "testmerchant@abaa";
    process.env.BAKONG_MERCHANT_ID = "123456789012345";
    process.env.BAKONG_ACQUIRING_BANK = "ABA Bank";
    process.env.KHQR_CURRENCY = "KHR";

    try {
      const khqr = createDynamicKhqr({
        orderId: "KH-2026-MERCH1",
        amountUsd: 1.65,
      });

      expect(khqr.qrType).toBe("merchant");
      expect(khqr.currency).toBe("KHR");
      expect(khqr.amountKhr).toBe(6765);
      expect(BakongKHQR.verify(khqr.qrPayload).isValid).toBe(true);

      const decoded = BakongKHQR.decode(khqr.qrPayload);
      expect(decoded.data.merchantType).toBe("30");
      expect(decoded.data.bakongAccountID).toBe("testmerchant@abaa");
      expect(decoded.data.merchantID).toBe("123456789012345");
      expect(decoded.data.acquiringBank).toBe("ABA Bank");
    } finally {
      if (prevAcc === undefined) delete process.env.BAKONG_ACCOUNT_ID;
      else process.env.BAKONG_ACCOUNT_ID = prevAcc;
      if (prevMid === undefined) delete process.env.BAKONG_MERCHANT_ID;
      else process.env.BAKONG_MERCHANT_ID = prevMid;
      if (prevBank === undefined) delete process.env.BAKONG_ACQUIRING_BANK;
      else process.env.BAKONG_ACQUIRING_BANK = prevBank;
      if (prevCur === undefined) delete process.env.KHQR_CURRENCY;
      else process.env.KHQR_CURRENCY = prevCur;
    }
  });

  it("reports backend capabilities accurately", () => {
    const caps = getBackendCapabilities();
    expect(caps.idCheckerProviders.roblox).toBe("official-free");
    expect(caps.idCheckerProviders.genshin).toBe("enka-free");
    expect(typeof caps.supplierMode).toBe("string");
  });

  it.each([
    ["mlbb", "mlbb-86", 1.38],
    ["pubg-mobile", "pubg-325", 4.75],
    ["honor-of-kings", "hok-240", 2.95],
    ["genshin-impact", "gi-welkin", 4.35],
    ["valorant", "val-475", 4.95],
    ["roblox", "rbx-400", 3.49],
  ])("shows and charges the regular price for %s / %s without a code", (gameSlug, packageId, priceUsd) => {
    const game = GAMES_CATALOG.find((g) => g.slug === gameSlug);
    expect(game.packages.find((pkg) => pkg.id === packageId).priceUsd).toBe(priceUsd);
    expect(resolveAuthoritativePrice({ gameSlug, packageId })).toMatchObject({
      ok: true, subtotalUsd: priceUsd, discountUsd: 0, finalUsd: priceUsd,
    });
  });

  it("matches PUBG Mobile checkout prices and rejects the retired generic pass", () => {
    const game = GAMES_CATALOG.find((g) => g.slug === "pubg-mobile");
    expect(game.packages.map((pkg) => pkg.priceUsd)).toEqual([
      0.99, 4.75, 9.5, 23, 47, 93, 0.99, 5.99, 11.99, 9.5, 55.55, 110,
      5.5, 10.5, 28.5, 0.99, 2.89, 4.7, 3.59, 2.99, 1.05,
    ]);
    for (const pkg of game.packages) {
      expect(resolveAuthoritativePrice({ gameSlug: game.slug, packageId: pkg.id })).toMatchObject({
        ok: true,
        packageNameEn: pkg.nameEn,
        packageNameKm: pkg.nameKm,
        finalUsd: pkg.priceUsd,
      });
    }
    expect(resolveAuthoritativePrice({ gameSlug: game.slug, packageId: "pubg-rp" }).ok).toBe(false);
  });

  it("offers the current Robux amounts in order and rejects retired packages", () => {
    const roblox = GAMES_CATALOG.find((game) => game.slug === "roblox");
    const amounts = [
      80, 100, 200, 300, 400, 500, 600, 700, 800, 900,
      1000, 2000, 3000, 4000,
    ];
    expect(roblox.packages.map((pkg) => pkg.id)).toEqual(amounts.map((n) => `rbx-${n}`));
    for (const pkg of roblox.packages) {
      expect(resolveAuthoritativePrice({ gameSlug: "roblox", packageId: pkg.id })).toMatchObject({
        ok: true,
        packageNameEn: pkg.nameEn,
        packageNameKm: pkg.nameKm,
        finalUsd: pkg.priceUsd,
      });
    }
    for (const packageId of ["rbx-1500", "rbx-1700", "rbx-2500", "rbx-3500", "rbx-4500", "rbx-10000"]) {
      expect(resolveAuthoritativePrice({ gameSlug: "roblox", packageId }).ok).toBe(false);
    }
  });

  it("keeps Roblox on its dedicated provider", async () => {
    const avatarUrl = "https://tr.rbxcdn.com/test.png";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ data: [{ name: "Roblox", displayName: "Roblox", id: 1 }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ targetId: 1, state: "Completed", imageUrl: avatarUrl }] }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const res = await resolvePlayerNickname({ gameSlug: "roblox", userId: "Roblox" });
      expect(res).toMatchObject({ verified: true, nickname: "Roblox (@Roblox)", source: "roblox-official", avatarUrl });
      expect(fetchMock.mock.calls[1][0]).toContain("avatar-headshot?userIds=1&");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("still verifies Roblox when the thumbnail service fails", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ data: [{ name: "Builder", id: 22 }] }))
      .mockRejectedValueOnce(new Error("timeout")));
    try {
      const res = await resolvePlayerNickname({ gameSlug: "roblox", userId: "Builder" });
      expect(res).toMatchObject({ verified: true, nickname: "Builder (@Builder)" });
      expect(res.avatarUrl).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("parses real ABA Merchant USD and KHR notification alert text accurately", () => {
    expect(parseAbaAlertText("$1.65 paid by SOKHA DARA to SAY RETHY")).toEqual({
      currency: "USD",
      amountUsd: 1.65,
      orderId: null,
    });
    expect(parseAbaAlertText("You received USD 0.22 (Ref KH-2026-AB12)")).toEqual({
      currency: "USD",
      amountUsd: 0.22,
      orderId: "KH-2026-AB12",
    });
    expect(parseAbaAlertText("KHR 6,765 paid by RITHY")).toEqual({
      currency: "KHR",
      amountKhr: 6765,
      orderId: null,
    });
  });
});

describe("Phase 1 Security Hardening & Authoritative Pricing", () => {
  it("pauses Free Fire sales while retaining the catalog for prior orders", () => {
    expect(AVAILABLE_GAMES.map(game => game.slug)).toEqual(
      GAMES_CATALOG.filter(game => game.slug !== "free-fire").map(game => game.slug)
    );
    for (const packageId of Object.keys(SERVER_CATALOG_PRICING["free-fire"].packages)) {
      expect(resolveAuthoritativePrice({ gameSlug: "free-fire", packageId })).toMatchObject({
        ok: false,
        error: "Top-ups for this game are temporarily unavailable",
      });
    }
  });

  it("keeps server catalog pricing & promo codes 100% in sync with frontend catalog", () => {
    expect(Object.keys(SERVER_CATALOG_PRICING).sort()).toEqual(
      GAMES_CATALOG.map((g) => g.slug).sort()
    );

    for (const game of GAMES_CATALOG) {
      const serverGame = SERVER_CATALOG_PRICING[game.slug];
      expect(serverGame).toBeDefined();
      expect(Object.keys(serverGame.packages).sort()).toEqual(
        game.packages.map((p) => p.id).sort()
      );
      for (const pkg of game.packages) {
        expect(serverGame.packages[pkg.id].priceUsd).toBe(pkg.priceUsd);
        expect(Boolean(serverGame.packages[pkg.id].hidden)).toBe(Boolean(pkg.hidden));
      }
    }

    // Hidden draft packages (Weekly/Monthly Elite Pack) must be rejected by server pricing
    expect(
      resolveAuthoritativePrice({ gameSlug: "mlbb", packageId: "mlbb-weekly-elite" }).ok
    ).toBe(false);
    expect(
      resolveAuthoritativePrice({ gameSlug: "mlbb", packageId: "mlbb-monthly-elite" }).ok
    ).toBe(false);

    // Ensure MLBB no longer uses misleading 2x Bonus badges
    const mlbb = GAMES_CATALOG.find((g) => g.slug === "mlbb");
    expect(mlbb?.packages.some((p) => p.tag === "doubleBonus")).toBe(false);
  });

  it.each([
    ["mlbb-weekly-pass", 1.60, 0.07],
    ["mlbb-weekly-x2", 3.20, 0.13],
    ["mlbb-weekly-x3", 4.80, 0.19],
  ])("charges $1.60 per pass for %s with bobby160", async (packageId, amountUsd, discountUsd) => {
    const res = createMockRes();
    await createKhqrHandler({
      socket: { remoteAddress: "192.0.2.160" },
      method: "POST",
      headers: { "content-type": "application/json" },
      body: {
        termsAccepted: true, gameSlug: "mlbb", packageId,
        promoCode: " Bobby160 ", amountUsd: 0.01, discountUsd: 1.66,
        accountDisplay: "184920341 (2514)", playerIdRaw: "184920341", zoneId: "2514",
      },
    }, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.amountUsd).toBe(amountUsd);
    expect(res.body.order).toMatchObject({ promoCode: "bobby160", discountUsd, amountUsd });
  });

  it("leaves mixed combos and diamonds at regular prices", () => {
    for (const packageId of ["mlbb-165-weekly", "mlbb-275-weekly", "mlbb-3688"]) {
      expect(resolveAuthoritativePrice({ gameSlug: "mlbb", packageId, promoCode: "bobby160" }))
        .toMatchObject({ ok: true, discountUsd: 0, finalUsd: SERVER_CATALOG_PRICING.mlbb.packages[packageId].priceUsd });
    }
  });

  it("ignores client-tampered amountUsd & disabled promo codes on POST /api/khqr/create", async () => {
    // Direct unit check: disabled promo codes apply $0 discount and keep authoritative price
    const withDisabledPromo = resolveAuthoritativePrice({
      gameSlug: "mlbb",
      packageId: "mlbb-3688",
      promoCode: "MLBB10",
    });
    expect(withDisabledPromo.ok).toBe(true);
    expect(withDisabledPromo.subtotalUsd).toBe(52);
    expect(withDisabledPromo.discountUsd).toBe(0);
    expect(withDisabledPromo.finalUsd).toBe(52);

    // Tampered request attempting to pay $0.01 for 3,688 Diamonds ($52.00)
    const res = createMockRes();
    await createKhqrHandler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: {
          termsAccepted: true,
          gameSlug: "mlbb",
          packageId: "mlbb-3688",
          amountUsd: 0.01,
          discountUsd: 51.99,
          promoCode: "MIKU5",
          accountDisplay: "184920341 (2514)",
          playerIdRaw: "184920341",
        },
      },
      res
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.amountUsd).toBe(52);
    expect(res.body.order.amountUsd).toBe(52);
    expect(res.body.order.discountUsd).toBe(0);

    // Unknown package rejected with 400
    const badRes = createMockRes();
    await createKhqrHandler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: { termsAccepted: true, gameSlug: "mlbb", packageId: "fake-pkg-9999", amountUsd: 0.01 },
      },
      badRes
    );
    expect(badRes.statusCode).toBe(400);
  });

  it("blocks mode:'demo' payment bypass when live BAKONG_ACCOUNT_ID is set and ALLOW_DEMO_SIMULATE=false", async () => {
    const prevAcc = process.env.BAKONG_ACCOUNT_ID;
    const prevDemo = process.env.ALLOW_DEMO_SIMULATE;
    process.env.BAKONG_ACCOUNT_ID = "testmerchant@abaa";
    process.env.ALLOW_DEMO_SIMULATE = "false";

    try {
      const createRes = createMockRes();
      await createKhqrHandler(
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: { termsAccepted: true, gameSlug: "mlbb", packageId: "mlbb-55", playerIdRaw: "123456789" },
        },
        createRes
      );
      const orderId = createRes.body.orderId;

      const checkRes = createMockRes();
      await checkKhqrHandler(
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: { orderId, mode: "demo" },
        },
        checkRes
      );

      expect(checkRes.statusCode).toBe(403);
      expect(checkRes.body.paid).toBe(false);
    } finally {
      if (prevAcc === undefined) delete process.env.BAKONG_ACCOUNT_ID;
      else process.env.BAKONG_ACCOUNT_ID = prevAcc;
      if (prevDemo === undefined) delete process.env.ALLOW_DEMO_SIMULATE;
      else process.env.ALLOW_DEMO_SIMULATE = prevDemo;
    }
  });

  it("enforces admin token on PATCH/POST /api/orders and blocks unauthenticated order scraping", async () => {
    const prevAdmin = process.env.ADMIN_SECRET;
    process.env.ADMIN_SECRET = "test-admin-secret-999";

    try {
      // Unauthenticated PATCH must return 401
      const patchUnauth = createMockRes();
      await ordersHandler(
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: { orderId: "KH-2026-ANY", status: "completed" },
        },
        patchUnauth
      );
      expect(patchUnauth.statusCode).toBe(401);

      // Unauthenticated empty GET returns empty list (no full dump scraping)
      const getPublicEmpty = createMockRes();
      await ordersHandler({ method: "GET", headers: {}, query: {} }, getPublicEmpty);
      expect(getPublicEmpty.statusCode).toBe(200);
      expect(getPublicEmpty.body.orders).toEqual([]);

      // Admin GET with valid x-admin-token succeeds
      const getAdmin = createMockRes();
      await ordersHandler(
        {
          method: "GET",
          headers: { "x-admin-token": "test-admin-secret-999" },
          query: {},
        },
        getAdmin
      );
      expect(getAdmin.statusCode).toBe(200);
      expect(Array.isArray(getAdmin.body.orders)).toBe(true);
    } finally {
      if (prevAdmin === undefined) delete process.env.ADMIN_SECRET;
      else process.env.ADMIN_SECRET = prevAdmin;
    }
  });

  it("enforces TELEGRAM_WEBHOOK_SECRET on POST /api/telegram/webhook when configured", async () => {
    const prevSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    process.env.TELEGRAM_WEBHOOK_SECRET = "tg-secret-xyz";

    try {
      const badRes = createMockRes();
      await telegramWebhookHandler(
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "wrong-secret" },
          body: {},
        },
        badRes
      );
      expect(badRes.statusCode).toBe(401);

      const okRes = createMockRes();
      await telegramWebhookHandler(
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "tg-secret-xyz" },
          body: {},
        },
        okRes
      );
      expect(okRes.statusCode).toBe(200);
    } finally {
      if (prevSecret === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
      else process.env.TELEGRAM_WEBHOOK_SECRET = prevSecret;
    }
  });
});

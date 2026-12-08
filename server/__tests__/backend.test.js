import { describe, expect, it } from "vitest";
import { BakongKHQR } from "bakong-khqr";
import { createDynamicKhqr } from "../lib/bakongKhqr.js";
import { resolvePlayerNickname } from "../lib/playerLookup.js";
import { getBackendCapabilities } from "../lib/env.js";
import { parseAbaAlertText } from "../../api/payments/aba-alert.js";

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

    process.env.BAKONG_ACCOUNT_ID = "abaakhppxxx@abaa";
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
      expect(decoded.data.bakongAccountID).toBe("abaakhppxxx@abaa");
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

  it("resolves a real Roblox account or falls back gracefully if offline", async () => {
    const res = await resolvePlayerNickname({
      gameSlug: "roblox",
      userId: "Roblox",
    });
    expect(res.valid).toBe(true);
    expect(res.verified).toBe(true);
    expect(res.nickname).toBeTruthy();
    expect(["roblox-official", "demo-fallback"]).toContain(res.source);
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

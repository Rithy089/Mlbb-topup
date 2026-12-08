import { describe, expect, it } from "vitest";
import { BakongKHQR } from "bakong-khqr";
import { createDynamicKhqr } from "../lib/bakongKhqr.js";
import { resolvePlayerNickname } from "../lib/playerLookup.js";
import { getBackendCapabilities } from "../lib/env.js";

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
});

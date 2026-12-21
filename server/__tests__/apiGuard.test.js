import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_BODY_BYTES, protectApi } from "../lib/apiGuard.js";
import orders from "../../api/orders.js";
import verify from "../../api/verify-player.js";

function request(ip = "192.0.2.1") {
  return {
    socket: { remoteAddress: ip },
    method: "POST", headers: { "content-type": "application/json" }, body: {},
  };
}

async function call(handler, req = request()) {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
  await handler(req, res);
  return res;
}

const success = (req, res) => res.status(200).json({ ok: true });

describe("Storefront API protection", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL", "");
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("throttles a burst, ignores untrusted forwarding headers and refills after a wait", async () => {
    const work = vi.fn(success);
    const create = protectApi("create", work);
    for (let i = 0; i < 4; i++) expect((await call(create)).code).toBe(200);
    const req = request();
    req.headers["x-forwarded-for"] = "192.0.2.10";
    req.headers["x-vercel-forwarded-for"] = "192.0.2.10";
    const blocked = await call(create, req);
    expect(blocked.code).toBe(429);
    expect(blocked.headers["Retry-After"]).toBe("10");
    expect(work).toHaveBeenCalledTimes(4);
    expect((await call(create, request("192.0.2.2"))).code).toBe(200);
    expect((await call(protectApi("check", success))).code).toBe(200);
    vi.advanceTimersByTime(10000);
    expect((await call(create)).code).toBe(200);
  });

  it("groups IPv6 addresses in one /64 on Vercel while keeping unrelated networks separate", async () => {
    vi.stubEnv("VERCEL", "1");
    const create = protectApi("create", success);
    const req = request();
    for (let i = 1; i <= 5; i++) {
      req.headers["x-vercel-forwarded-for"] = "2001:db8:1234::" + i;
      expect((await call(create, req)).code).toBe(i === 5 ? 429 : 200);
    }
    req.headers["x-vercel-forwarded-for"] = "2001:db8:1235::1";
    expect((await call(create, req)).code).toBe(200);
  });

  it("limits sustained creation even when short-term tokens have refilled", async () => {
    const create = protectApi("create", success);
    for (let i = 0; i < 20; i++) {
      expect((await call(create)).code).toBe(200);
      vi.advanceTimersByTime(11000);
    }
    expect((await call(create)).code).toBe(429);
    vi.advanceTimersByTime(380000);
    expect((await call(create)).code).toBe(200);
  });

  it("bounds in-flight work and releases slots on failure", async () => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const create = protectApi("create", async () => { await wait; throw new Error("private"); });
    const jobs = Array.from({ length: 12 }, (_, i) => call(create, request("192.0.2." + (1 + Math.floor(i / 2)))));
    expect((await call(create)).code).toBe(429);
    expect((await call(create, request("192.0.2.20"))).code).toBe(503);
    release();
    const results = await Promise.all(jobs);
    expect(results[0].data.error).toBe("Request failed");
    expect((await call(create)).code).toBe(500);
  });

  it("rejects large or malformed requests before reaching the handler", async () => {
    const work = vi.fn(success);
    const check = protectApi("check", work);
    const req = request();
    expect((await call(check, { ...req, body: { value: "x".repeat(MAX_BODY_BYTES) } })).code).toBe(413);
    expect((await call(check, { ...req, body: [] })).code).toBe(400);
    expect((await call(check, { ...req, headers: {} })).code).toBe(415);
    expect((await call(check, { ...req, headers: { "sec-fetch-site": "cross-site" } })).code).toBe(403);
    expect((await call(check, { ...req, method: "GET" })).code).toBe(405);
    expect(work).not.toHaveBeenCalled();
  });

  it("uses a single restricted query for order status and never searches public player IDs", async () => {
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fake");
    const fetchMock = vi.fn(async () => Response.json([{
      order_id: "KH-2026-ABCD01", status: "processing", payment_confirmed: true,
      player_id_raw: "123456", payment_ref: "private", verified_nickname: "private",
    }]));
    vi.stubGlobal("fetch", fetchMock);
    const get = query => call(orders, { ...request(), method: "GET", query });
    expect((await get({ q: "123456" })).data.orders).toEqual([]);
    expect((await get({ ids: Array(26).fill("KH-2026-ABCD01").join(",") })).data.orders).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    const result = await get({ ids: "KH-2026-ABCD01,KH-2026-ABCD02" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.data.orders).toEqual([{ orderId: "KH-2026-ABCD01", status: "processing", paymentConfirmed: true }]);
  });

  it("validates accounts and shares a single lookup between simultaneous checks", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: [{ name: "Demo", displayName: "Demo", id: 123 }] }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await call(verify, { ...request(), body: { gameSlug: "unknown", userId: "test" } })).code).toBe(400);
    const req = { ...request(), body: { gameSlug: "roblox", userId: "Demo" } };
    await Promise.all([call(verify, req), call(verify, req)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe("live player checks without reseller credentials", () => {
    beforeEach(() => {
      for (const key of ["CUSTOM_ID_CHECKER_URL", "RAPIDAPI_KEY", "MOOGOLD_PARTNER_ID", "MOOGOLD_SECRET"]) {
        vi.stubEnv(key, "");
      }
    });
    const player = { gameSlug: "mlbb", userId: "123456789", zoneId: "12345" };

    it("checks the exact ID and zone, caches successful checks and rejects another zone", async () => {
      const lookup = vi.fn()
        .mockResolvedValueOnce(Response.json({ valid: "valid", name: "សុខា", openid: "private" }))
        .mockResolvedValueOnce(Response.json({ valid: "invalid", name: "" }, { status: 400 }));
      vi.stubGlobal("fetch", lookup);
      const req = { ...request("192.0.2.31"), body: player };
      expect((await call(verify, req)).data).toEqual({
        valid: true, verified: true, nickname: "សុខា", source: "g2bulk",
      });
      expect(lookup).toHaveBeenCalledWith("https://api.g2bulk.com/v1/games/checkPlayerId",
        expect.objectContaining({ method: "POST",
          body: JSON.stringify({ game: "mlbb", user_id: player.userId, server_id: player.zoneId }) }));
      expect((await call(verify, req)).data.cached).toBe(true);
      expect((await call(verify, { ...req, body: { ...player, zoneId: "2345" } })).data)
        .toMatchObject({ verified: false, errorKey: "playerNotFound" });
      expect(lookup).toHaveBeenCalledTimes(2);
    });

    it("never verifies on errors, never caches outages, and allows a retry", async () => {
      vi.stubGlobal("fetch", vi.fn()
        .mockRejectedValueOnce(new Error("timeout"))
        .mockResolvedValueOnce(Response.json({ valid: "valid", name: " " }))
        .mockResolvedValueOnce(Response.json({ valid: "invalid" }, { status: 502 }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(Response.json({ valid: "valid", name: "Player" })));
      const req = { ...request("192.0.2.32"), body: { ...player, zoneId: "3456" } };
      for (const code of [503, 503, 503, 429]) {
        const result = await call(verify, req);
        expect(result.code).toBe(code);
        expect(result.data.verified).toBe(false);
        expect(result.data.nickname).toBeUndefined();
      }
      expect((await call(verify, req)).data.nickname).toBe("Player");
    });
  });
});

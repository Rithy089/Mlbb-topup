import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import create from "../../api/khqr/create.js";
import check from "../../api/khqr/check.js";
import { createDynamicKhqr } from "../lib/bakongKhqr.js";
import { sendTelegramOrderAlert } from "../lib/telegramBot.js";

vi.mock("../lib/telegramBot.js", () => ({ sendTelegramOrderAlert: vi.fn() }));
vi.mock("../lib/orderStore.js", () => ({
  getOrderById: vi.fn(), hasSupabase: () => false, upsertOrder: vi.fn(),
}));

const checkout = {
  termsAccepted: true,
  playerIdRaw: "123456", zoneId: "2345",
  gameSlug: "mlbb", packageId: "mlbb-55", accountDisplay: "123456 (2345)", amountUsd: 0.01,
};
const payment = { id: 123456789012, type: "bakong", amount: 0.93, currency: "USD" };
let provider;
let session;
let client = 0;

async function post(handler, body) {
  const res = {
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
  await handler({
    method: "POST", headers: { "content-type": "application/json" },
    socket: { remoteAddress: "192.0.2." + client }, body,
  }, res);
  return res;
}

async function start() {
  provider.mockResolvedValueOnce(Response.json(session));
  const result = await post(create, checkout);
  expect(result.code).toBe(200);
  const { orderId, paymentToken } = result.data;
  return { orderId, paymentToken, mode: "khqrpay" };
}

describe("KHQR PAY without a database", () => {
  beforeEach(() => {
    client++;
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("PAYMENT_PROVIDER", "khqrpay");
    vi.stubEnv("KHQRPAY_API_KEY", "fake-test-credential");
    vi.stubEnv("BAKONG_ACCOUNT_ID", "test@bakong");
    vi.stubEnv("BAKONG_MERCHANT_ID", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("ALLOW_DEMO_SIMULATE", "true");
    provider = vi.fn();
    vi.stubGlobal("fetch", provider);
    sendTelegramOrderAlert.mockResolvedValue({ sent: true });
    session = {
      ok: true, ...payment, status: "Pending",
      expires_at: new Date(Date.now() + 600_000).toISOString(),
      qr: createDynamicKhqr({ orderId: "KH-2026-TEST01", amountUsd: 0.93, currency: "USD" }).qrPayload,
    };
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses catalog USD pricing, the provider expiry and a private server credential", async () => {
    provider.mockResolvedValueOnce(Response.json(session));
    const { data } = await post(create, checkout);
    expect(provider).toHaveBeenCalledWith("https://khqrpay.site/api/v1/bakong/create", expect.objectContaining({
      body: JSON.stringify({ amount: 0.93 }),
      headers: expect.objectContaining({
        Authorization: "Bearer fake-test-credential", "Idempotency-Key": data.orderId,
      }),
    }));
    expect(data).toMatchObject({
      mode: "live-khqr", paymentMethod: "khqr", allowDemoSimulate: false, amountKhr: 3813,
      amountUsd: 0.93, expiresAt: Date.parse(session.expires_at), qrPayload: session.qr,
    });
    expect(JSON.stringify(data)).not.toContain("fake-test-credential");
  });

  it.each([undefined, false, "true", 1])("rejects termsAccepted=%s before requesting a QR", async (termsAccepted) => {
    const req = { ...checkout, termsAccepted };
    if (termsAccepted === undefined) delete req.termsAccepted;
    const result = await post(create, req);
    expect(result.code).toBe(400);
    expect(result.data.error).toMatch(/terms/i);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects retired bank options before requesting a payment QR", async () => {
    for (const paymentMethod of ["aba", "acleda", "wing"]) {
      expect((await post(create, { ...checkout, paymentMethod })).code).toBe(400);
    }
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects duplicate checkouts and invalid player IDs before spending quota", async () => {
    await start();
    expect((await post(create, checkout)).code).toBe(429);
    expect((await post(create, { ...checkout, zoneId: "bad" })).code).toBe(400);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("fails closed on a missing key, provider error or incorrect QR", async () => {
    vi.stubEnv("KHQRPAY_API_KEY", "");
    expect((await post(create, checkout)).code).toBe(503);
    expect(provider).not.toHaveBeenCalled();
    vi.stubEnv("KHQRPAY_API_KEY", "fake-test-credential");
    provider.mockResolvedValueOnce(new Response("quota", { status: 429 }));
    expect((await post(create, checkout)).code).toBe(502);
    session.qr = createDynamicKhqr({ orderId: "KH-2026-TEST02", amountUsd: 1, currency: "USD" }).qrPayload;
    provider.mockResolvedValueOnce(Response.json(session));
    expect((await post(create, checkout)).code).toBe(502);
  });

  it("rejects substituted orders, altered tokens, slips and demo requests without calling the provider", async () => {
    const input = await start();
    for (const change of [
      { orderId: "KH-2026-OTHER123" }, { paymentToken: input.paymentToken + "x" },
      { paymentToken: undefined }, { mode: "slip" }, { mode: "demo" }, { mode: "bakong" },
    ]) {
      expect((await post(check, { ...input, ...change })).code).toBe(403);
    }
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it.each([["Pending", "processing"], ["Expired", "expired"], ["Failed", "expired"], ["UnderPaid", "review"]])(
    "never credits %s", async (status, expected) => {
      const input = await start();
      provider.mockResolvedValueOnce(Response.json({ ok: true, payment: { ...payment, status } }));
      expect((await post(check, input)).data).toMatchObject({ paid: false, status: expected });
      expect(sendTelegramOrderAlert).not.toHaveBeenCalled();
    }
  );

  it("shares overlapping signed checks and briefly caches pending status", async () => {
    const input = await start();
    provider.mockResolvedValueOnce(Response.json({ ok: true, payment: { ...payment, status: "Pending" } }));
    const responses = await Promise.all([post(check, input), post(check, input)]);
    expect(responses.every(res => res.code === 200 && !res.data.paid)).toBe(true);
    expect((await post(check, input)).data.status).toBe("processing");
    expect(provider).toHaveBeenCalledTimes(2); // one create and one status request
  });

  it("rejects mismatched paid responses", async () => {
    const input = await start();
    for (const change of [{ id: 987654321012 }, { amount: 0.01 }, { type: "aba" }, { currency: "KHR" }]) {
      provider.mockResolvedValueOnce(Response.json({ ok: true, payment: { ...payment, status: "Paid", ...change } }));
      expect((await post(check, input)).code).toBe(502);
    }
    expect(sendTelegramOrderAlert).not.toHaveBeenCalled();
  });

  it("checks the signed payment ID and reports payment separately from delivery", async () => {
    const input = await start();
    for (let i = 0; i < 2; i++) {
      provider.mockResolvedValueOnce(Response.json({ ok: true, payment: { ...payment, status: "Paid" } }));
      const res = await post(check, { ...input, paymentId: "ignored", md5: "ignored" });
      expect(provider).toHaveBeenLastCalledWith("https://khqrpay.site/api/v1/payment?id=123456789012", expect.anything());
      expect(res.data).toMatchObject({
        paid: true, order: { orderId: input.orderId, status: "processing", paymentConfirmed: true },
      });
    }
    expect(sendTelegramOrderAlert).toHaveBeenCalledTimes(1);
  });
});

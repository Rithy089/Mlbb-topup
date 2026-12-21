import crypto from "node:crypto";
import { loadLocalEnv, paymentProvider } from "./env.js";

/**
 * Constant-time string comparison to avoid timing leaks on API secrets.
 */
export function safeSecretEqual(provided, expected) {
  const a = Buffer.from(String(provided || ""), "utf8");
  const b = Buffer.from(String(expected || ""), "utf8");
  if (!a.length || !b.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Checks if an incoming HTTP request carries a valid `ADMIN_SECRET`
 * via `x-admin-token` or `Authorization: Bearer <token>`.
 */
export function isAdminRequest(req) {
  loadLocalEnv();
  const configured = (process.env.ADMIN_SECRET || "").trim();
  if (!configured) return false;

  const headerToken = req.headers?.["x-admin-token"] || "";
  const authHeader = String(req.headers?.authorization || "");
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const candidate = String(headerToken || bearerToken || "").trim();
  return safeSecretEqual(candidate, configured);
}

/**
 * Demo simulation is ONLY allowed when:
 * - No live `BAKONG_ACCOUNT_ID` is configured (pure demo sandbox), OR
 * - `ALLOW_DEMO_SIMULATE=true` is explicitly enabled in env.
 */
export function isDemoSimulateAllowed() {
  loadLocalEnv();
  if (paymentProvider() !== "bakong") return false;
  const hasLiveAccount = Boolean((process.env.BAKONG_ACCOUNT_ID || "").trim());
  const explicitlyEnabled =
    String(process.env.ALLOW_DEMO_SIMULATE || "false").toLowerCase() === "true";
  return !hasLiveAccount || explicitlyEnabled;
}

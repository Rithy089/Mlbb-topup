import { isIP } from "node:net";

export const MAX_BODY_BYTES = 16 * 1024;

// Limits apply to each running API instance. Keep separate budgets so a busy
// checkout cannot use the slots reserved for payment checks and delivery.
const policies = {
  create:   { methods: ["POST"], burst: 4,  perMinute: 6,   parallel: 2, capacity: 12, tenMinutes: 20 },
  check:    { methods: ["POST"], burst: 8,  perMinute: 30,  parallel: 3, capacity: 24, tenMinutes: 150 },
  verify:   { methods: ["POST"], burst: 6,  perMinute: 15,  parallel: 2, capacity: 12, tenMinutes: 60 },
  orders:   { methods: ["GET", "PATCH", "POST"], burst: 15, perMinute: 60, parallel: 4, capacity: 24 },
  health:   { methods: ["GET"],  burst: 10, perMinute: 30,  parallel: 2, capacity: 8 },
  telegram: { methods: ["POST"], burst: 30, perMinute: 120, parallel: 8, capacity: 16 },
  aba:      { methods: ["POST"], burst: 15, perMinute: 60,  parallel: 4, capacity: 12 },
};

export function clientKey(req) {
  // Only trust platform-set headers behind Vercel. Direct callers cannot
  // change their local quota by supplying forwarding headers.
  const address = process.env.VERCEL === "1"
    ? req.headers?.["x-vercel-forwarded-for"] || req.headers?.["x-real-ip"]
    : req.socket?.remoteAddress;
  if (typeof address !== "string") return "unknown";
  const ip = address.split(",", 1)[0].trim().toLowerCase();
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || ip.includes("%")) return "unknown";
  if (ip.startsWith("::ffff:") && isIP(ip.slice(7)) === 4) return ip.slice(7);
  // Group IPv6 privacy addresses by their network prefix.
  const canonical = new URL("http://[" + ip + "]/").hostname.slice(1, -1);
  const [prefix, suffix] = canonical.split("::");
  const left = prefix ? prefix.split(":") : [];
  const right = suffix ? suffix.split(":") : [];
  return [...left, ...Array(8 - left.length - right.length).fill("0"), ...right].slice(0, 4).join(":");
}

function reject(res, status, error, retrySeconds) {
  if (retrySeconds) res.setHeader?.("Retry-After", String(retrySeconds));
  return res.status(status).json({ error });
}

export function protectApi(route, handler) {
  const policy = policies[route];
  const clients = new Map();
  let active = 0;
  let lastSweep = 0;

  return async function guardedHandler(req, res) {
    res.setHeader?.("Cache-Control", "private, no-store");
    res.setHeader?.("X-Content-Type-Options", "nosniff");
    if (!policy.methods.includes(req.method)) return reject(res, 405, "Method not allowed");
    if (req.url?.length > 2048) return reject(res, 414, "Request URL too long");
    if (req.headers?.["sec-fetch-site"] === "cross-site") return reject(res, 403, "Cross-site request denied");
    if (Number(req.headers?.["content-length"]) > MAX_BODY_BYTES) return reject(res, 413, "Request too large");

    const now = Date.now();
    if (now - lastSweep >= 60_000) {
      for (const [key, entry] of clients) {
        if (!entry.active && now - entry.time >= (policy.tenMinutes ? 600_000 : 60_000)) clients.delete(key);
      }
      lastSweep = now;
    }
    const key = clientKey(req);
    let entry = clients.get(key);
    if (!entry) {
      if (clients.size >= 4096) {
        // Evict the least recently used idle entry rather than lock out new visitors.
        for (const [id, candidate] of clients) {
          if (!candidate.active) {
            clients.delete(id);
            break;
          }
        }
      }
      entry = { tokens: policy.burst, time: now, active: 0, count: 0, reset: now + 600_000 };
    }
    clients.delete(key);
    clients.set(key, entry);
    if (now >= entry.reset) {
      entry.count = 0;
      entry.reset = now + 600_000;
    }
    if (policy.tenMinutes && entry.count >= policy.tenMinutes) {
      return reject(res, 429, "Too many requests", Math.ceil((entry.reset - now) / 1000));
    }
    const interval = 60_000 / policy.perMinute;
    entry.tokens = Math.min(policy.burst, entry.tokens + Math.max(0, now - entry.time) / interval);
    entry.time = now;
    if (entry.tokens < 1 || entry.active >= policy.parallel) {
      const wait = Math.max(1, Math.ceil((1 - entry.tokens) * interval / 1000));
      return reject(res, 429, "Too many requests", wait);
    }
    if (active >= policy.capacity) return reject(res, 503, "Service busy", 5);
    entry.tokens--;
    entry.count++;

    if (req.method !== "GET") {
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.["content-type"] || "")) {
        return reject(res, 415, "Expected application/json");
      }
      try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
          return reject(res, 400, "Expected a JSON object");
        }
        if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) {
          return reject(res, 413, "Request too large");
        }
      } catch {
        return reject(res, 400, "Invalid JSON");
      }
    }

    active++;
    entry.active++;
    try {
      return await handler(req, res);
    } catch {
      if (!res.headersSent) return reject(res, 500, "Request failed");
    } finally {
      active--;
      entry.active--;
    }
  };
}

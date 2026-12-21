import http from "node:http";
import { loadLocalEnv } from "./lib/env.js";
import { MAX_BODY_BYTES } from "./lib/apiGuard.js";
import healthHandler from "../api/health.js";
import verifyPlayerHandler from "../api/verify-player.js";
import khqrCreateHandler from "../api/khqr/create.js";
import khqrCheckHandler from "../api/khqr/check.js";
import ordersHandler from "../api/orders.js";
import telegramWebhookHandler from "../api/telegram/webhook.js";
import abaAlertHandler from "../api/payments/aba-alert.js";
import { listenForDeliveryButtons } from "./lib/telegramPolling.js";

loadLocalEnv();

const PORT = Number(process.env.API_PORT || 3001);

const ROUTES = {
  "/api/health": healthHandler,
  "/api/verify-player": verifyPlayerHandler,
  "/api/khqr/create": khqrCreateHandler,
  "/api/khqr/check": khqrCheckHandler,
  "/api/orders": ordersHandler,
  "/api/telegram/webhook": telegramWebhookHandler,
  "/api/payments/aba-alert": abaAlertHandler,
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      if (size > MAX_BODY_BYTES) return;
      size += c.length;
      if (size > MAX_BODY_BYTES) return reject(new RangeError("Payload too large"));
      chunks.push(c);
    });
    req.on("end", () => {
      if (size > MAX_BODY_BYTES) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function wrapResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.headersSent) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer({
  headersTimeout: 8000,
  requestTimeout: 15000,
  connectionsCheckingInterval: 2000,
  maxHeaderSize: 16384,
}, async (req, res) => {
  if (Number(req.headers["content-length"]) > MAX_BODY_BYTES) {
    res.setHeader("Connection", "close");
    return wrapResponse(res).status(413).json({ error: "Request too large" });
  }
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
  } catch {
    return wrapResponse(res).status(400).json({ error: "Invalid URL" });
  }
  const handler = Object.hasOwn(ROUTES, parsedUrl.pathname) && ROUTES[parsedUrl.pathname];

  if (!handler) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "Not found" }));
  }

  req.query = Object.fromEntries(parsedUrl.searchParams.entries());
  try {
    req.body =
      req.method === "POST" || req.method === "PATCH" || req.method === "PUT"
        ? await readJsonBody(req)
        : {};
  } catch (err) {
    if (err instanceof RangeError) {
      res.setHeader("Connection", "close");
      return wrapResponse(res).status(413).json({ error: "Request too large" });
    }
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "Invalid JSON body" }));
  }

  await handler(req, wrapResponse(res));
});
server.maxConnections = 128;
server.maxRequestsPerSocket = 100;

// Only the local Vite proxy needs access to the development payment API.
server.listen(PORT, "localhost", () => {
  if (process.env.TELEGRAM_LOCAL_POLLING === "true" &&
      process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    void listenForDeliveryButtons();
  }
  console.log(`🚀 MIKU TOPUP API server running on http://localhost:${PORT}`);
});

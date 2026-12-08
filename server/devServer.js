import http from "node:http";
import { loadLocalEnv } from "./lib/env.js";
import healthHandler from "../api/health.js";
import verifyPlayerHandler from "../api/verify-player.js";
import khqrCreateHandler from "../api/khqr/create.js";
import khqrCheckHandler from "../api/khqr/check.js";
import ordersHandler from "../api/orders.js";
import telegramWebhookHandler from "../api/telegram/webhook.js";
import abaAlertHandler from "../api/payments/aba-alert.js";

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
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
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

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  const parsedUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
  const handler = ROUTES[parsedUrl.pathname];

  if (!handler) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: `Not found: ${parsedUrl.pathname}` }));
  }

  req.query = Object.fromEntries(parsedUrl.searchParams.entries());
  try {
    req.body =
      req.method === "POST" || req.method === "PATCH" || req.method === "PUT"
        ? await readJsonBody(req)
        : {};
  } catch {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "Invalid JSON body" }));
  }

  await handler(req, wrapResponse(res));
});

server.listen(PORT, () => {
  console.log(`🚀 KHPLAY Top-Up API server running on http://localhost:${PORT}`);
});

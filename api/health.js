import { protectApi } from "../server/lib/apiGuard.js";
import { getBackendCapabilities } from "../server/lib/env.js";

async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  return res.status(200).json({
    ok: true,
    service: "miku-topup-api",
    capabilities: getBackendCapabilities(),
    timestamp: new Date().toISOString(),
  });
}

export default protectApi("health", handler);

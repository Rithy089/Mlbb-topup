import { protectApi } from "../server/lib/apiGuard.js";
import { resolvePlayerNickname } from "../server/lib/playerLookup.js";
import { validPlayer } from "../server/lib/account.js";

async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { gameSlug, userId, zoneId = "", server = "" } = req.body || {};
    if (!validPlayer(gameSlug, userId, zoneId, server)) {
      return res.status(400).json({
        valid: false,
        verified: false,
        error: "Invalid game or account",
      });
    }

    const result = await resolvePlayerNickname({
      gameSlug,
      userId,
      zoneId,
      server,
    });

    if (result.errorKey === "tooManyRequests") return res.status(429).json(result);
    if (result.errorKey === "lookupUnavailable") return res.status(503).json(result);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({
      valid: false,
      verified: false,
      error: "Verification failed",
    });
  }
}

export default protectApi("verify", handler);

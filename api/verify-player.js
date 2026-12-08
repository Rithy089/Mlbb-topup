import { resolvePlayerNickname } from "../server/lib/playerLookup.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { gameSlug, userId, zoneId = "", server = "" } = req.body || {};
    if (!gameSlug || !userId) {
      return res.status(400).json({
        valid: false,
        verified: false,
        error: "gameSlug and userId are required",
      });
    }

    const result = await resolvePlayerNickname({
      gameSlug,
      userId,
      zoneId,
      server,
    });

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({
      valid: false,
      verified: false,
      error: err?.message || "Verification failed",
    });
  }
}

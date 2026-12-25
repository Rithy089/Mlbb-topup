import crypto from "node:crypto";
import { loadLocalEnv } from "./env.js";

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 min cache to save API quota
const lookupCache = new Map();
const pendingLookups = new Map();

// Public nickname validation only. This does not place an order or use a wallet.
const g2bulkGames = {
  mlbb: "mlbb",
  mcgg: "magic_chess_gogo",
  "free-fire": "freefire_sgmy",
  "pubg-mobile": "pubgm",
  "honor-of-kings": "hok",
  valorant: "valorant_kh",
};

async function lookupG2Bulk(gameSlug, userId, zoneId) {
  const game = g2bulkGames[gameSlug];
  if (!game) return null;
  const res = await fetch("https://api.g2bulk.com/v1/games/checkPlayerId", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      game,
      user_id: userId,
      ...(zoneId ? { server_id: zoneId } : {}),
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (res.status === 429) return { errorKey: "tooManyRequests" };
  if (!res.ok && res.status !== 400) return null;
  const data = await res.json();
  // The live endpoint also returns HTTP 400 for a mismatched MLBB zone.
  if (data?.valid === "invalid") return { found: false, source: "g2bulk" };
  if (res.ok && data?.valid === "valid" && typeof data.name === "string") {
    return { found: true, nickname: data.name.trim(), source: "g2bulk" };
  }
  return null;
}

/**
 * 1) Official FREE Roblox Users API — zero API key required.
 */
async function lookupRobloxOfficial(username) {
  const res = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const user = data?.data?.[0];
  if (!user) {
    return {
      found: false,
      source: "roblox-official",
      error: "Roblox username not found.",
    };
  }
  return {
    found: true,
    nickname: `${user.displayName} (@${user.name})`,
    region: `ID #${user.id}`,
    source: "roblox-official",
  };
}

/**
 * 2) Public FREE Enka Network API for Genshin Impact UID — zero API key required.
 */
async function lookupGenshinEnka(uid, server) {
  const res = await fetch(`https://enka.network/api/uid/${encodeURIComponent(uid)}/?info`, {
    headers: { "User-Agent": "KHPlayTopUp/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 404) {
    return {
      found: false,
      source: "enka-official",
      error: "Genshin Impact UID not found.",
    };
  }
  if (!res.ok) return null;
  const data = await res.json();
  const info = data?.playerInfo;
  if (!info?.nickname) return null;
  return {
    found: true,
    nickname: info.nickname,
    region: info.level ? `${server || "Asia"} • AR ${info.level}` : server || "Asia",
    source: "enka-official",
  };
}

/**
 * 3) MooGold Reseller API product validation (included with MooGold partner account).
 */
const mooGoldProducts = {
  mlbb: "15145",
  "free-fire": "428075",
  "pubg-mobile": "6963",
  "genshin-impact": "428075",
};

async function lookupMooGold(gameSlug, userId, zoneId, server) {
  const partnerId = process.env.MOOGOLD_PARTNER_ID;
  const secretKey = process.env.MOOGOLD_SECRET;
  if (!partnerId || !secretKey) return null;

  const productId = mooGoldProducts[gameSlug];
  if (!productId) return null;

  const pathStr = "product/validate";
  const payload = JSON.stringify({
    path: pathStr,
    data: {
      "product-id": productId,
      "User ID": userId,
      ...(zoneId ? { "Server ID": zoneId } : {}),
      ...(server ? { Server: server } : {}),
    },
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const authSignature = crypto
    .createHmac("sha256", secretKey)
    .update(payload + timestamp + pathStr)
    .digest("hex");
  const basicAuth = Buffer.from(`${partnerId}:${secretKey}`).toString("base64");

  const res = await fetch("https://moogold.com/wp-json/v1/api/product/validate", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      timestamp,
      auth: authSignature,
      "Content-Type": "application/json",
    },
    body: payload,
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (data?.status === "true" && data?.username) {
    return {
      found: true,
      nickname: data.username,
      region: server || "Global",
      source: "moogold",
    };
  }
  return null;
}

/**
 * 4) Cheapest Managed Multi-Game ID Checker: RapidAPI Game ID Checker (free tier available).
 */
async function lookupRapidApi(gameSlug, userId, zoneId) {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) return null;

  const host = process.env.RAPIDAPI_ID_CHECKER_HOST || "game-id-checker-api.p.rapidapi.com";
  const gameMap = {
    mlbb: "mlbb",
    "free-fire": "freefire",
    "pubg-mobile": "pubgm",
    "honor-of-kings": "hok",
    "genshin-impact": "genshin",
    valorant: "valorant",
  };
  const apiGame = gameMap[gameSlug];
  if (!apiGame) return null;

  const res = await fetch(`https://${host}/check`, {
    method: "POST",
    headers: {
      "X-RapidAPI-Key": apiKey,
      "X-RapidAPI-Host": host,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      game: apiGame,
      player_id: userId,
      ...(zoneId ? { zone_id: zoneId } : {}),
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const nickname = data?.nickname || data?.username || data?.data?.username || data?.name;
  if (nickname) {
    return {
      found: true,
      nickname: String(nickname),
      region: data?.region || "SEA",
      source: "rapidapi",
    };
  }
  return null;
}

/**
 * 5) Optional self-hosted open-source checker (e.g., `check-ign` microservice URL).
 */
async function lookupCustomEndpoint(gameSlug, userId, zoneId, server) {
  const customUrl = process.env.CUSTOM_ID_CHECKER_URL;
  if (!customUrl) return null;
  const url = new URL(customUrl);
  url.searchParams.set("game", gameSlug);
  url.searchParams.set("id", userId);
  if (zoneId) url.searchParams.set("zone", zoneId);
  if (server) url.searchParams.set("server", server);

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const nickname = data?.nickname || data?.username || data?.name;
  if (!nickname) return null;
  return {
    found: true,
    nickname: String(nickname),
    region: data?.region || server || "SEA",
    source: "custom",
  };
}

/**
 * Unified player nickname lookup with 5-minute caching and graceful fallback.
 */
export async function resolvePlayerNickname({ gameSlug, userId, zoneId = "", server = "" }) {
  loadLocalEnv();
  const cleanId = String(userId || "").trim();
  const cleanZone = String(zoneId || "").trim();
  const cacheKey = JSON.stringify([gameSlug, cleanId, cleanZone, server]);

  const cached = lookupCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.result, cached: true };
  }

  if (!pendingLookups.has(cacheKey)) {
    const lookup = performLookup(gameSlug, cleanId, cleanZone, server).then(result => {
      if (result.verified) {
        if (lookupCache.size >= 1000) lookupCache.delete(lookupCache.keys().next().value);
        lookupCache.set(cacheKey, { result, expiresAt: Date.now() + CACHE_TTL_MS });
      }
      return result;
    }).finally(() => pendingLookups.delete(cacheKey));
    pendingLookups.set(cacheKey, lookup);
  }
  return pendingLookups.get(cacheKey);
}

async function performLookup(gameSlug, cleanId, cleanZone, server) {
  let liveResult = null;
  try {
    if (gameSlug === "roblox") {
      liveResult = await lookupRobloxOfficial(cleanId);
    } else if (gameSlug === "genshin-impact") {
      liveResult = await lookupGenshinEnka(cleanId, server);
    }

    const hasOverride = process.env.CUSTOM_ID_CHECKER_URL || process.env.RAPIDAPI_KEY ||
      (mooGoldProducts[gameSlug] && process.env.MOOGOLD_PARTNER_ID && process.env.MOOGOLD_SECRET);
    if (gameSlug === "mcgg" && !process.env.CUSTOM_ID_CHECKER_URL) {
      liveResult = await lookupG2Bulk(gameSlug, cleanId, cleanZone);
    } else if (!liveResult && hasOverride) {
      liveResult =
        (await lookupCustomEndpoint(gameSlug, cleanId, cleanZone, server)) ||
        (await lookupMooGold(gameSlug, cleanId, cleanZone, server)) ||
        (await lookupRapidApi(gameSlug, cleanId, cleanZone));
    } else if (!liveResult) {
      liveResult = await lookupG2Bulk(gameSlug, cleanId, cleanZone);
    }
  } catch {
    liveResult = null;
  }

  if (liveResult?.found && typeof liveResult.nickname === "string" && liveResult.nickname.trim()) {
    return {
      valid: true,
      verified: true,
      nickname: liveResult.nickname,
      region: liveResult.region,
      source: liveResult.source,
    };
  }
  if (liveResult?.found === false) {
    return {
      valid: false,
      verified: false,
      errorKey: "playerNotFound",
      source: liveResult.source,
    };
  }
  return { valid: false, verified: false, errorKey: liveResult?.errorKey ?? "lookupUnavailable" };
}

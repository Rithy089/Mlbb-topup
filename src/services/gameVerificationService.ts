import type {
  AccountInputValues,
  GameSlug,
  PlayerVerificationResult,
} from "../types/topup";

const CAMBODIA_MOCK_NICKNAMES: Record<GameSlug, string[]> = {
  mcgg: ["Dara_Chess", "Sokha_KH", "Rithy_GoGo"],
  mlbb: ["Rithy_KH", "Sovann.ML", "Dara_Mythic", "Vannak_PP", "Bopha_Carry", "Kosal_Tank"],
  "free-fire": ["KH_BOOYAH", "Sokha_FF", "Mony_Headshot", "Ratha_PRO", "Nita_Sniper"],
  "pubg-mobile": ["Angkor_Ace", "Visal_PUBG", "Channa_MVP", "Phearom_KH", "Sothea_99"],
  "honor-of-kings": ["Vireak_HOK", "Sreyneang_KH", "Piseth_King", "Khemara_Mid"],
  "genshin-impact": ["AetherKH", "LuminePP", "SovannTraveler", "DaraArchon"],
  valorant: ["RithyRadiant", "VannakAce", "SotheaClutch", "BophaJett"],
  roblox: ["DaraBuilderKH", "SokhaBlox", "NitaPlaysKH", "VisalRBX"],
};

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function validateAccountInputs(
  gameSlug: GameSlug,
  values: AccountInputValues
): PlayerVerificationResult {
  const userId = values.userId.trim();
  const zoneId = values.zoneId.trim();

  if (!userId) {
    return { valid: false, verified: false, errorKey: "errRequired" };
  }

  switch (gameSlug) {
    case "mcgg":
    case "mlbb": {
      if (!/^\d{6,12}$/.test(userId)) {
        return { valid: false, verified: false, errorKey: "errMlbbUserId" };
      }
      if (!/^\d{4,5}$/.test(zoneId)) {
        return { valid: false, verified: false, errorKey: "errMlbbZoneId" };
      }
      return { valid: true, verified: false };
    }

    case "genshin-impact": {
      if (!/^\d{9}$/.test(userId)) {
        return { valid: false, verified: false, errorKey: "errGenshinUid" };
      }
      return { valid: true, verified: false };
    }

    case "valorant": {
      if (!/^[^#\s]{2,16}#[A-Za-z0-9]{2,6}$/.test(userId)) {
        return { valid: false, verified: false, errorKey: "errRiotId" };
      }
      return { valid: true, verified: false };
    }

    case "roblox": {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(userId)) {
        return { valid: false, verified: false, errorKey: "errRobloxUsername" };
      }
      return { valid: true, verified: false };
    }

    case "free-fire":
    case "pubg-mobile":
    case "honor-of-kings":
    default: {
      if (!/^\d{6,15}$/.test(userId)) {
        return { valid: false, verified: false, errorKey: "errNumericId" };
      }
      return { valid: true, verified: false };
    }
  }
}

export function formatAccountDisplay(
  gameSlug: GameSlug,
  values: AccountInputValues
): string {
  const userId = values.userId.trim();
  if (!userId) return "";
  if ((gameSlug === "mlbb" || gameSlug === "mcgg") && values.zoneId.trim()) {
    return `${userId} (${values.zoneId.trim()})`;
  }
  if (gameSlug === "genshin-impact") {
    return `${userId} • ${values.server || "Asia"}`;
  }
  return userId;
}

export function demoAccountMode() {
  return import.meta.env.VITE_DEMO_ONLY === "true";
}

export async function verifyGameAccount(
  gameSlug: GameSlug,
  values: AccountInputValues
): Promise<PlayerVerificationResult> {
  const validation = validateAccountInputs(gameSlug, values);
  if (!validation.valid) {
    return validation;
  }

  // Attempt live backend lookup first (works in Vite dev with `npm run dev:api` and on Vercel)
  if (!demoAccountMode()) {
    try {
      const res = await fetch("/api/verify-player", {
        signal: AbortSignal.timeout(12000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug,
          userId: values.userId.trim(),
          zoneId: values.zoneId.trim(),
          server: values.server,
        }),
      });
      if (res.status === 429) return { valid: false, verified: false, errorKey: "tooManyRequests" };
      if (res.ok) {
        const data = (await res.json()) as {
          valid?: boolean;
          verified?: boolean;
          nickname?: string;
          region?: string;
          source?: string;
          errorKey?: string;
        };
        if (data.valid === true && data.verified === true &&
            typeof data.nickname === "string" && data.nickname.trim() &&
            data.source !== "demo" && data.source !== "demo-fallback") {
          return {
            valid: true,
            verified: true,
            nickname: data.nickname.trim(),
            region: data.region,
            source: data.source,
          };
        }
        if (data.valid === false && data.errorKey === "playerNotFound") {
          return {
            valid: false,
            verified: false,
            errorKey: gameSlug === "mlbb" ? "mlbbPlayerNotFound" : "playerNotFound",
            source: data.source,
          };
        }
      }
    } catch {
      // A failed live request must not create a simulated verification.
    }
    return { valid: false, verified: false, errorKey: "lookupUnavailable" };
  }

  // Standalone demo build only.
  await new Promise((resolve) => window.setTimeout(resolve, 450));

  if (gameSlug === "valorant") {
    const [riotName] = values.userId.trim().split("#");
    return {
      valid: true,
      verified: true,
      nickname: riotName,
      region: "AP / SEA",
      source: "demo",
    };
  }

  if (gameSlug === "roblox") {
    return {
      valid: true,
      verified: true,
      nickname: `@${values.userId.trim()}`,
      region: "Global",
      source: "demo",
    };
  }

  const pool = CAMBODIA_MOCK_NICKNAMES[gameSlug];
  const idx = hashSeed(`${gameSlug}:${values.userId}:${values.zoneId}`) % pool.length;

  return {
    valid: true,
    verified: true,
    nickname: pool[idx],
    region: gameSlug === "genshin-impact" ? values.server || "Asia" : "Cambodia / SEA",
    source: "demo",
  };
}

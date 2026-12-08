import type {
  AccountInputValues,
  GameSlug,
  PlayerVerificationResult,
} from "../types/topup";

const CAMBODIA_MOCK_NICKNAMES: Record<GameSlug, string[]> = {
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
  if (gameSlug === "mlbb" && values.zoneId.trim()) {
    return `${userId} (${values.zoneId.trim()})`;
  }
  if (gameSlug === "genshin-impact") {
    return `${userId} • ${values.server || "Asia"}`;
  }
  return userId;
}

/**
 * INTEGRATION POINT — Game Account Verification (Nickname Check)
 * Replace the mock lookup below with your real supplier API call (e.g., Smile.One,
 * Codashop/MooGold/APIGames/Digiflazz backend proxy) via `fetch("/api/verify-player", ...)`.
 */
export async function verifyGameAccount(
  gameSlug: GameSlug,
  values: AccountInputValues
): Promise<PlayerVerificationResult> {
  const validation = validateAccountInputs(gameSlug, values);
  if (!validation.valid) {
    return validation;
  }

  // Simulated network latency for realistic UX
  await new Promise((resolve) => window.setTimeout(resolve, 680));

  if (gameSlug === "valorant") {
    const [riotName] = values.userId.trim().split("#");
    return {
      valid: true,
      verified: true,
      nickname: riotName,
      region: "AP / SEA",
    };
  }

  if (gameSlug === "roblox") {
    return {
      valid: true,
      verified: true,
      nickname: `@${values.userId.trim()}`,
      region: "Global",
    };
  }

  const pool = CAMBODIA_MOCK_NICKNAMES[gameSlug];
  const idx = hashSeed(`${gameSlug}:${values.userId}:${values.zoneId}`) % pool.length;

  return {
    valid: true,
    verified: true,
    nickname: pool[idx],
    region: gameSlug === "genshin-impact" ? values.server || "Asia" : "Cambodia / SEA",
  };
}

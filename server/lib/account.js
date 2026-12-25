import { genshinServer, hokId, mcggId, validRiotId } from "../../shared/playerFormats.js";

const playerFormats = new Map([
  ["mcgg", mcggId],
  ["mlbb", /^\d{6,12}$/],
  ["free-fire", /^\d{6,15}$/],
  ["pubg-mobile", /^\d{6,15}$/],
  ["honor-of-kings", hokId],
  ["roblox", /^[A-Za-z0-9_]{3,20}$/],
]);

export function validPlayer(gameSlug, userId, zoneId, server = "") {
  if (typeof userId !== "string") return false;
  if (gameSlug === "genshin-impact") return zoneId === "" && !!server && genshinServer(userId) === server;
  return (gameSlug === "valorant" ? validRiotId(userId) : playerFormats.get(gameSlug)?.test(userId)) &&
    typeof zoneId === "string" && (gameSlug === "mlbb" || gameSlug === "mcgg" ? /^\d{4,5}$/.test(zoneId) : zoneId === "") &&
    ["", "Asia", "America", "Europe", "TW/HK/MO"].includes(server);
}

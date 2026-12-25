const playerFormats = new Map([
  ["mcgg", /^\d{6,12}$/],
  ["mlbb", /^\d{6,12}$/],
  ["free-fire", /^\d{6,15}$/],
  ["pubg-mobile", /^\d{6,15}$/],
  ["honor-of-kings", /^\d{6,15}$/],
  ["genshin-impact", /^\d{9}$/],
  ["roblox", /^[A-Za-z0-9_]{3,20}$/],
  ["valorant", /^[^#\s]{2,16}#[A-Za-z0-9]{2,6}$/],
]);

export function validPlayer(gameSlug, userId, zoneId, server = "") {
  return typeof userId === "string" && playerFormats.get(gameSlug)?.test(userId) &&
    typeof zoneId === "string" && (gameSlug === "mlbb" || gameSlug === "mcgg" ? /^\d{4,5}$/.test(zoneId) : zoneId === "") &&
    ["", "Asia", "America", "Europe", "TW/HK/MO"].includes(server);
}

// Pausing sales keeps the catalog available for historical orders.
const pausedGames = new Set(["free-fire"]);

export function isTopupOpen(slug) {
  return !pausedGames.has(slug);
}

import type { AccountInputValues, GameSlug } from "../types/topup";

const SAVED_ACCOUNTS_KEY = "khplay_saved_accounts_v1";

export interface SavedAccountEntry {
  values: AccountInputValues;
  display: string;
  nickname?: string;
  updatedAt: string;
}

type SavedAccountsMap = Partial<Record<GameSlug, SavedAccountEntry[]>>;

export const DEMO_ACCOUNT_PRESETS: Record<GameSlug, AccountInputValues> = {
  mcgg: { userId: "12345678", zoneId: "12345", server: "" },
  mlbb: { userId: "184920341", zoneId: "2514", server: "" },
  "free-fire": { userId: "2481903712", zoneId: "", server: "" },
  "pubg-mobile": { userId: "5129840123", zoneId: "", server: "" },
  "honor-of-kings": { userId: "90238471625", zoneId: "", server: "" },
  "genshin-impact": { userId: "812345678", zoneId: "", server: "Asia" },
  valorant: { userId: "Rithy#KH01", zoneId: "", server: "" },
  roblox: { userId: "DaraGamerKH", zoneId: "", server: "" },
};

function readAll(): SavedAccountsMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as SavedAccountsMap) : {};
  } catch {
    return {};
  }
}

export function getSavedAccounts(gameSlug: GameSlug): SavedAccountEntry[] {
  const all = readAll();
  return all[gameSlug] ?? [];
}

export function saveRecentAccount(
  gameSlug: GameSlug,
  values: AccountInputValues,
  display: string,
  nickname?: string
): SavedAccountEntry[] {
  if (typeof window === "undefined" || !values.userId.trim()) return [];
  const all = readAll();
  const current = all[gameSlug] ?? [];
  const nextEntry: SavedAccountEntry = {
    values: {
      userId: values.userId.trim(),
      zoneId: values.zoneId.trim(),
      server: values.server,
    },
    display,
    nickname,
    updatedAt: new Date().toISOString(),
  };

  const deduped = current.filter((item) => item.display !== display);
  const nextList = [nextEntry, ...deduped].slice(0, 3);
  all[gameSlug] = nextList;
  window.localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(all));
  return nextList;
}

import { isTopupOpen } from "../../shared/topupAvailability.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Zap } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import type { GameSlug } from "../types/topup";

interface ActivityEntry {
  player: string;
  gameSlug: GameSlug;
  itemEn: string;
  itemKm: string;
  agoEn: string;
  agoKm: string;
}

const feedItems: ActivityEntry[] = [
  {
    player: "Rithy_KH",
    gameSlug: "mlbb",
    itemEn: "MLBB Weekly Diamond Pass",
    itemKm: "MLBB Weekly Diamond Pass",
    agoEn: "14s",
    agoKm: "១៤វិនាទី",
  },
  {
    player: "Sokha_FF",
    gameSlug: "free-fire",
    itemEn: "Free Fire 520 Diamonds",
    itemKm: "Free Fire 520 ពេជ្រ",
    agoEn: "32s",
    agoKm: "៣២វិនាទី",
  },
  {
    player: "Angkor_Ace",
    gameSlug: "pubg-mobile",
    itemEn: "PUBG Mobile 660 UC",
    itemKm: "PUBG Mobile 660 UC",
    agoEn: "1m",
    agoKm: "១នាទី",
  },
  {
    player: "Sovann.ML",
    gameSlug: "mlbb",
    itemEn: "MLBB 514 Diamonds",
    itemKm: "MLBB 514 ពេជ្រ",
    agoEn: "2m",
    agoKm: "២នាទី",
  },
  {
    player: "AetherKH",
    gameSlug: "genshin-impact",
    itemEn: "Genshin Welkin Moon",
    itemKm: "Genshin Welkin Moon",
    agoEn: "3m",
    agoKm: "៣នាទី",
  },
  {
    player: "Vireak_HOK",
    gameSlug: "honor-of-kings",
    itemEn: "HOK Weekly Card Plus",
    itemKm: "HOK Weekly Card Plus",
    agoEn: "4m",
    agoKm: "៤នាទី",
  },
];

const LIVE_FEED_ITEMS = feedItems.filter(item => isTopupOpen(item.gameSlug));

export function LiveActivityTicker() {
  const { t, pick } = useI18n();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % LIVE_FEED_ITEMS.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, []);

  const current = LIVE_FEED_ITEMS[index];

  return (
    <Link
      to={`/topup/${current.gameSlug}`}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-[#0F1A26]/90 px-3.5 py-2.5 text-xs sm:text-sm transition hover:border-cyan-400/40"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {t("liveFeedBadge")}
        </span>
        <p key={index} className="truncate text-slate-200 animate-fade-in">
          <strong className="text-white">{current.player}</strong>{" "}
          <span className="text-slate-400">{t("liveFeedJustToppedUp")}</span>{" "}
          <strong className="text-cyan-300">{pick(current.itemEn, current.itemKm)}</strong>
          <span className="ml-1.5 text-[11px] text-slate-500">
            • {pick(current.agoEn, current.agoKm)} {t("liveFeedAgo")}
          </span>
        </p>
      </div>

      <span className="hidden sm:inline-flex shrink-0 items-center gap-1 text-xs font-bold text-cyan-300 group-hover:translate-x-0.5 transition-transform">
        <Zap className="h-3.5 w-3.5 text-amber-300" />
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </Link>
  );
}

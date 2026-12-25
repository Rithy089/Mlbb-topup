import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Flame, Gamepad2, Monitor, Smartphone, Sparkles } from "lucide-react";
import { AVAILABLE_GAMES } from "../data/games";
import { useI18n } from "../i18n/useI18n";
import { GameArtwork } from "./GameArtwork";
import { formatUsd } from "../config/store";

type FilterTab = "all" | "popular" | "mobile" | "pc";

interface GameGridProps {
  searchQuery: string;
  onClearSearch: () => void;
}

export function GameGrid({ searchQuery, onClearSearch }: GameGridProps) {
  const { t, pick } = useI18n();
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  const tabs: { id: FilterTab; label: string; icon: typeof Gamepad2 }[] = [
    { id: "all", label: t("filterAll"), icon: Gamepad2 },
    { id: "popular", label: t("filterPopular"), icon: Flame },
    { id: "mobile", label: t("filterMobile"), icon: Smartphone },
    { id: "pc", label: t("filterPc"), icon: Monitor },
  ];

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AVAILABLE_GAMES.filter((game) => {
      if (activeTab === "popular" && !game.popular) return false;
      if (activeTab === "mobile" && !game.platforms.includes("mobile")) return false;
      if (activeTab === "pc" && !game.platforms.includes("pc")) return false;

      if (!q) return true;
      return (
        game.name.toLowerCase().includes(q) ||
        game.shortName.toLowerCase().includes(q) ||
        game.publisher.toLowerCase().includes(q) ||
        game.currencyNameEn.toLowerCase().includes(q)
      );
    });
  }, [activeTab, searchQuery]);

  return (
    <section id="popular-games" className="game-shelf scroll-mt-36 md:scroll-mt-24">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
            {t("popularGamesTitle")}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">{t("popularGamesSubtitle")}</p>
        </div>

        {/* Category Filter Pills */}
        <div className="game-tabs flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200 shadow-sm shadow-cyan-500/20"
                    : "border-white/10 bg-[#151C2F]/80 text-slate-300 hover:border-white/20 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredGames.length === 0 ? (
        <div className="mt-6 glass-surface rounded-2xl p-8 text-center">
          <p className="text-base font-bold text-white">{t("noGamesFoundTitle")}</p>
          <p className="mt-1.5 text-sm text-slate-400">{t("noGamesFoundDesc")}</p>
          <button
            type="button"
            onClick={() => {
              onClearSearch();
              setActiveTab("all");
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cyan-400/15 border border-cyan-400/40 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-400/25"
          >
            {t("clearSearch")}
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3 xl:gap-4">
          {filteredGames.map((game) => {
            const visiblePackages = game.packages.filter((p) => !p.hidden);
            const minPrice = Math.min(...visiblePackages.map((p) => p.priceUsd));
            return (
              <Link
                key={game.slug}
                to={`/topup/${game.slug}`}
                className="game-tile group relative flex flex-col overflow-hidden rounded-2xl border border-cyan-300/15 bg-gradient-to-b from-[#0C253B] to-[#071929] transition-all duration-300 hover:-translate-y-1.5 hover:border-cyan-300/75 hover:shadow-[0_18px_42px_-10px_rgba(34,211,238,0.45)]"
              >
                {/* Artwork */}
                <div className="relative aspect-square w-full overflow-hidden bg-[#0B0F19]">
                  <GameArtwork
                    slug={game.slug}
                    region={game.region && { code: game.region.code, name: pick(game.region.nameEn, game.region.nameKm) }}
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                  />

                  {/* Featured / Delivery Pill */}
                  <div className={`absolute top-2.5 flex flex-wrap gap-1.5 ${game.region ? "right-2.5" : "left-2.5"}`}>
                    {game.featured && (
                      <span title={t("featuredBadge")} className="km-badge inline-flex items-center gap-1 rounded-full bg-amber-400 p-1.5 xl:px-2.5 xl:py-0.5 text-[10px] font-extrabold text-slate-950 shadow">
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span className="sr-only xl:not-sr-only">{t("featuredBadge")}</span>
                      </span>
                    )}
                  </div>

                  <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C253B] via-[#0C253B]/60 to-transparent ${game.region ? "h-[15%]" : "h-[30%]"}`} />
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 pt-1.5">
                  <div>
                    <p className="hidden sm:block text-[11px] font-semibold text-cyan-300/90">
                      {pick(game.deliveryBadgeEn, game.deliveryBadgeKm)}
                    </p>
                    <h3 className="mt-0.5 font-display text-xs sm:text-sm text-balance font-bold text-white group-hover:text-cyan-200 transition">
                      {game.name}
                    </h3>
                    <p className="hidden sm:block mt-0.5 text-[11px] text-slate-400">
                      {game.publisher} • {visiblePackages.length} {t("packagesCount")}
                    </p>
                  </div>

                  <div className="tile-price mt-2 flex items-center justify-between border-t border-white/[0.06] pt-1.5">
                    <span className="text-sm font-bold text-amber-300">
                      {formatUsd(minPrice)}+
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-400/15 p-1 xl:px-1.5 text-[11px] font-bold text-cyan-200 transition group-hover:bg-cyan-400 group-hover:text-slate-950">
                      <span className="sr-only xl:not-sr-only">{t("topUpNow")}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

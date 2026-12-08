import { Link, useLocation, useNavigate } from "react-router-dom";
import { ReceiptText, Search, Sparkles, X, Coins } from "lucide-react";
import { STORE_CONFIG } from "../config/store";
import { useI18n } from "../i18n/useI18n";

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onOpenTrackOrder: () => void;
  onLanguageSwitched: (nextLang: "en" | "km") => void;
}

export function Navbar({
  searchQuery,
  onSearchChange,
  onOpenTrackOrder,
  onLanguageSwitched,
}: NavbarProps) {
  const { locale, setLocale, currencyMode, cycleCurrencyMode, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSearchInput = (value: string) => {
    onSearchChange(value);
    if (location.pathname !== "/" && value.trim().length > 0) {
      navigate("/");
    }
  };

  const handleLangClick = (next: "en" | "km") => {
    if (next === locale) return;
    setLocale(next);
    onLanguageSwitched(next);
  };

  const currencyLabel =
    currencyMode === "dual"
      ? "$/៛"
      : currencyMode === "usd"
        ? "USD"
        : "KHR";

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0F19]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-2.5 sm:gap-4">
          {/* Store Logo */}
          <Link
            to="/"
            onClick={() => onSearchChange("")}
            className="flex shrink-0 items-center gap-2.5 group"
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-amber-400 p-[1.5px] shadow-lg shadow-cyan-500/20 transition-transform group-hover:scale-105">
              <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#0B0F19]">
                <Sparkles className="h-5 w-5 text-cyan-300" />
              </div>
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                {STORE_CONFIG.storeName}
                <span className="ml-1 text-cyan-400">{STORE_CONFIG.storeSubtitle}</span>
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-slate-400 mt-0.5">
                {t("brandTagline")}
              </span>
            </div>
          </Link>

          {/* Desktop Quick Search Bar */}
          <div className="relative hidden md:flex flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-xl border border-white/10 bg-[#151C2F]/90 py-2 pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Currency Display Toggle */}
            <button
              type="button"
              onClick={cycleCurrencyMode}
              title={t("fxRateHint")}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#151C2F]/80 px-2.5 py-2 text-xs font-semibold text-amber-300 transition hover:border-amber-400/40 hover:bg-[#1A233A]"
            >
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span>{currencyLabel}</span>
            </button>

            {/* Track Order */}
            <button
              type="button"
              onClick={onOpenTrackOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151C2F]/80 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-200"
            >
              <ReceiptText className="h-4 w-4 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">{t("trackOrder")}</span>
            </button>

            {/* Prominent EN | ខ្មែរ Toggle */}
            <div
              role="group"
              aria-label="Language switcher"
              className="flex items-center rounded-xl border border-white/15 bg-[#121829] p-0.5"
            >
              <button
                type="button"
                onClick={() => handleLangClick("en")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  locale === "en"
                    ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLangClick("km")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  locale === "km"
                    ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ខ្មែរ
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="pb-3 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-xl border border-white/10 bg-[#151C2F]/90 py-2.5 pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400/70"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

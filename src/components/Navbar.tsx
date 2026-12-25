import { Link, useLocation, useNavigate } from "react-router-dom";
import { ReceiptText, Search, X, Coins, Snowflake } from "lucide-react";
import { STORE_CONFIG } from "../config/store";
import { useI18n } from "../i18n/useI18n";
import { BrandMascotLogo } from "./GameArtwork";

interface NavbarProps {
  christmas: boolean;
  onToggleChristmas: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onOpenTrackOrder: () => void;
  onLanguageSwitched: (nextLang: "en" | "km") => void;
}

export function Navbar({
  christmas,
  onToggleChristmas,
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
    <header className="sticky top-0 z-40 border-b border-cyan-300/15 bg-[#05141F]/88 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
        <div className="store-nav flex h-16 items-center justify-between gap-2.5 sm:gap-4">
          {/* Store Logo (Miku Nakano Khmer Style Mascot) */}
          <Link
            to="/"
            onClick={() => onSearchChange("")}
            className="flex shrink-0 items-center gap-2.5 sm:gap-3 group"
          >
            <BrandMascotLogo
              size="md"
              className="transition-transform duration-300 group-hover:scale-105"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
                {STORE_CONFIG.storeName}
                <span className="ml-1 bg-gradient-to-r from-cyan-300 via-sky-300 to-amber-300 bg-clip-text text-transparent">
                  {STORE_CONFIG.storeSubtitle}
                </span>
              </span>
              <span className="hidden sm:block text-[10px] font-semibold text-slate-400 mt-1">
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
              className="w-full rounded-xl border border-cyan-300/15 bg-[#0B2438]/90 py-2 pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-400/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label={t("clearSearch")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              className="theme-toggle"
              title={t(christmas ? "hideChristmas" : "showChristmas")}
              aria-label={t("christmasTheme")}
              aria-pressed={christmas}
              onClick={onToggleChristmas}
            >
              <Snowflake size={17} />
            </button>
            <button
              type="button"
              onClick={cycleCurrencyMode}
              title={t("fxRateHint")}
              className="inline-flex items-center gap-1 rounded-xl border border-cyan-300/15 bg-[#0B2438]/85 px-2.5 py-2 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/50 hover:bg-[#0F2F47]"
            >
              <Coins className="hidden sm:block h-3.5 w-3.5 shrink-0" />
              <span>{currencyLabel}</span>
            </button>

            {/* Track Order */}
            <button
              type="button"
              aria-label={t("trackOrder")}
              onClick={onOpenTrackOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/15 bg-[#0B2438]/85 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-100 transition hover:border-cyan-300/60 hover:bg-cyan-400/15 hover:text-cyan-100"
            >
              <ReceiptText className="h-4 w-4 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">{t("trackOrder")}</span>
            </button>

            {/* Prominent EN | ខ្មែរ Toggle */}
            <div
              role="group"
              aria-label="Language switcher"
              className="flex items-center rounded-xl border border-cyan-300/20 bg-[#081C2C] p-0.5"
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
              className="w-full rounded-xl border border-cyan-300/15 bg-[#0B2438]/90 py-2.5 pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label={t("clearSearch")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
      {christmas && (
        <div className="holiday-lights" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => <span key={i} />)}
        </div>
      )}
    </header>
  );
}

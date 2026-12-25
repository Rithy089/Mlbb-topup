import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { AVAILABLE_GAMES, PAYMENT_METHODS } from "../data/games";
import { BrandMascotLogo, PaymentMethodLogo } from "./GameArtwork";
import { getTelegramUrl, STORE_CONFIG } from "../config/store";
import { useI18n } from "../i18n/useI18n";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="mt-14 border-t border-cyan-300/15 bg-[#04111B]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Brand */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <BrandMascotLogo size="md" />
              <div className="flex flex-col">
                <span className="font-display text-lg font-extrabold text-white leading-none">
                  {STORE_CONFIG.storeName}
                  <span className="ml-1 bg-gradient-to-r from-amber-300 to-cyan-300 bg-clip-text text-transparent">
                    {STORE_CONFIG.storeSubtitle}
                  </span>
                </span>
                <span className="text-[11px] font-medium text-slate-400 mt-1">
                  {t("brandTagline")}
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs sm:text-sm text-slate-400 max-w-md">{t("footerDesc")}</p>

            {/* Accepted Local Payments */}
            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t("footerPayments")}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <div
                    key={pm.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#12192B] pr-3 pl-1.5 py-1"
                  >
                    <PaymentMethodLogo methodId={pm.id} size="sm" />
                    <span className="text-xs font-bold text-slate-200">{pm.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Popular Games */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t("footerGames")}
            </h3>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm text-slate-400">
              {AVAILABLE_GAMES.map((g) => (
                <li key={g.slug}>
                  <Link
                    to={`/topup/${g.slug}`}
                    className="transition hover:text-cyan-300"
                  >
                    {g.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Support */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t("footerSupport")}
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-slate-400">{t("footerSupportText")}</p>
            <a
              href={getTelegramUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#229ED9]/20 border border-[#229ED9]/45 px-4 py-2.5 text-xs sm:text-sm font-bold text-sky-200 transition hover:bg-[#229ED9]/30"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>{t("footerTelegramCta")}</span>
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-white/[0.06] pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {STORE_CONFIG.storeName} {STORE_CONFIG.storeSubtitle}.{" "}
            {t("fxRateHint")}
          </p>
          <p>{t("footerDisclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}

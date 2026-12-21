import { Send } from "lucide-react";
import { getTelegramUrl } from "../config/store";
import { useI18n } from "../i18n/useI18n";

interface FloatingTelegramProps {
  hasStickyBar?: boolean;
}

export function FloatingTelegram({ hasStickyBar = false }: FloatingTelegramProps) {
  const { t } = useI18n();

  return (
    <div
      className={`fixed right-4 z-30 flex items-center gap-2 group ${
        hasStickyBar ? "bottom-[calc(9rem+env(safe-area-inset-bottom))] lg:bottom-6" : "bottom-5"
      }`}
    >
      <span className="pointer-events-none hidden sm:inline-flex items-center rounded-xl border border-sky-400/30 bg-[#0F172A]/95 px-3 py-1.5 text-xs font-semibold text-sky-100 shadow-lg opacity-0 translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0">
        {t("telegramTooltip")}
      </span>
      <a
        href={getTelegramUrl()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("telegramTooltip")}
        title={t("telegramTooltip")}
        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2AABEE] to-[#1D8CC8] text-white shadow-[0_8px_24px_rgba(34,158,217,0.45)] transition hover:scale-105 active:scale-95"
      >
        <Send className="h-5 w-5 -translate-x-[1px] translate-y-[1px]" />
      </a>
    </div>
  );
}

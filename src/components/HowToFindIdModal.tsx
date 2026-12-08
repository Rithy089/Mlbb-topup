import { useEffect } from "react";
import { HelpCircle, X } from "lucide-react";
import type { GameCatalogItem } from "../types/topup";
import { useI18n } from "../i18n/useI18n";

interface HowToFindIdModalProps {
  game: GameCatalogItem;
  open: boolean;
  onClose: () => void;
}

export function HowToFindIdModal({ game, open, onClose }: HowToFindIdModalProps) {
  const { locale, t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const steps = locale === "km" ? game.howToFindKm : game.howToFindEn;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111827] p-5 sm:p-6 shadow-2xl animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                {t("howToFindModalTitle")}
              </h3>
              <p className="text-xs text-cyan-300">{game.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Example Box */}
        <div className="mt-4 rounded-xl border border-cyan-400/25 bg-cyan-400/[0.07] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300">
            {t("exampleFormat")}
          </p>
          <p className="mt-1 font-mono text-base font-bold text-white">
            {game.exampleIdDisplay}
          </p>
        </div>

        <ol className="mt-4 space-y-3">
          {steps.map((step, idx) => (
            <li key={step} className="flex items-start gap-3 text-xs sm:text-sm text-slate-200">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-cyan-300">
                {idx + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-sm font-bold text-slate-950 transition hover:brightness-110"
        >
          {t("gotIt")}
        </button>
      </div>
    </div>
  );
}

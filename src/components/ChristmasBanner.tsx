import { ArrowRight, Snowflake, X } from "lucide-react";
import { useI18n } from "../i18n/useI18n";

export function ChristmasBanner({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();

  return (
    <section className="winter-banner" aria-labelledby="winter-title">
      <div className="winter-scene" aria-hidden="true" />
      <div className="winter-snow" aria-hidden="true" />
      <div className="winter-copy">
        <span className="winter-kicker"><Snowflake size={15} /> MIKU TOPUP</span>
        <h1 id="winter-title">{t("merry")} <strong>{t("christmas")}</strong></h1>
        <p>{t("christmasWish")}</p>
        <a href="#popular-games" className="winter-action">
          {t("heroSlide2Cta")} <ArrowRight size={17} />
        </a>
      </div>
      <button type="button" className="winter-close" aria-label={t("hideChristmas")}
        title={t("hideChristmas")} onClick={onClose}>
        <X size={18} />
      </button>
    </section>
  );
}

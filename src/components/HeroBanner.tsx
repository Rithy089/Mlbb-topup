import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Zap } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import { BrandMascotLogo, PaymentMethodLogo } from "./GameArtwork";

interface HeroSlide {
  id: string;
  badgeKey: "heroSlide1Badge" | "heroSlide2Badge" | "heroSlide3Badge";
  titleKey: "heroSlide1Title" | "heroSlide2Title" | "heroSlide3Title";
  subtitleKey: "heroSlide1Subtitle" | "heroSlide2Subtitle" | "heroSlide3Subtitle";
  ctaKey: "heroSlide1Cta" | "heroSlide2Cta" | "heroSlide3Cta";
  gradient: string;
  accentPill: string;
  action: "mlbb" | "catalog";
  icon: "diamond" | "khqr" | "zap";
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "mlbb-weekly",
    badgeKey: "heroSlide1Badge",
    titleKey: "heroSlide1Title",
    subtitleKey: "heroSlide1Subtitle",
    ctaKey: "heroSlide1Cta",
    gradient: "from-[#06324A] via-[#08243A] to-[#061826]",
    accentPill: "bg-cyan-400/15 text-cyan-300 border-cyan-400/30",
    action: "mlbb",
    icon: "diamond",
  },
  {
    id: "khqr-zero-fee",
    badgeKey: "heroSlide2Badge",
    titleKey: "heroSlide2Title",
    subtitleKey: "heroSlide2Subtitle",
    ctaKey: "heroSlide2Cta",
    gradient: "from-[#3B1020] via-[#172136] to-[#061826]",
    accentPill: "bg-[#E1232E]/20 text-rose-200 border-[#E1232E]/40",
    action: "catalog",
    icon: "khqr",
  },
  {
    id: "instant-delivery",
    badgeKey: "heroSlide3Badge",
    titleKey: "heroSlide3Title",
    subtitleKey: "heroSlide3Subtitle",
    ctaKey: "heroSlide3Cta",
    gradient: "from-[#073647] via-[#0A253A] to-[#061826]",
    accentPill: "bg-amber-400/15 text-amber-300 border-amber-400/35",
    action: "catalog",
    icon: "zap",
  },
];

export function HeroBanner() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goNext = () => setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  const goPrev = () =>
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);

  const handleAction = (action: HeroSlide["action"]) => {
    if (action === "mlbb") {
      navigate("/topup/mlbb");
    } else {
      const el = document.getElementById("popular-games");
      el?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const slide = HERO_SLIDES[activeIndex];

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (delta > 45) goPrev();
        if (delta < -45) goNext();
        touchStartX.current = null;
      }}
      className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-white/10 shadow-2xl"
    >
      <div
        className={`relative bg-gradient-to-br ${slide.gradient} px-5 py-7 sm:px-9 sm:py-10 transition-colors duration-500`}
      >
        {/* Decorative background glows */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <span
              className={`km-badge inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] sm:text-xs font-bold tracking-wide ${slide.accentPill}`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              {t(slide.badgeKey)}
            </span>

            <h1 className="mt-3.5 font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {t(slide.titleKey)}
            </h1>

            <p className="mt-2.5 text-sm sm:text-base text-slate-300 max-w-lg">
              {t(slide.subtitleKey)}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleAction(slide.action)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-[0.98]"
              >
                <span>{t(slide.ctaKey)}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs font-semibold text-amber-300">
                {t("fxRateHint")}
              </span>
            </div>
          </div>

          {/* Right Highlight Visual Badge */}
          <div className="hidden md:flex shrink-0 items-center justify-center">
            {slide.icon === "diamond" && (
              <div className="relative flex h-48 w-48 flex-col items-center justify-center overflow-hidden rounded-3xl border border-amber-300/35 bg-gradient-to-br from-[#17254E] via-[#1B173D] to-[#0B0F19] p-3.5 shadow-[0_18px_45px_-12px_rgba(34,211,238,0.4)]">
                <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-amber-400/20 blur-2xl" />
                <div className="absolute right-2.5 top-2.5">
                  <BrandMascotLogo size="xs" />
                </div>
                <img
                  src="/images/packages/mlbb-weekly-pass.webp"
                  alt="MLBB Weekly Diamond Pass"
                  decoding="async"
                  className="h-28 w-28 object-contain drop-shadow-[0_10px_20px_rgba(34,211,238,0.45)] transition-transform duration-500 hover:scale-105"
                />
                <div className="mt-1 text-center">
                  <span className="block text-xl font-black text-white leading-tight">$1.67</span>
                  <span className="block text-xs font-bold text-amber-300">6,847 ៛</span>
                </div>
              </div>
            )}
            {slide.icon === "khqr" && (
              <div className="relative flex h-48 w-48 flex-col items-center justify-center rounded-3xl border border-rose-400/30 bg-white/[0.05] p-4 backdrop-blur-md shadow-2xl">
                <div className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E1232E] px-3 shadow-lg shadow-rose-600/35">
                  <img
                    src="/images/payments/khqr.webp"
                    alt="KHQR"
                    decoding="async"
                    className="h-5 w-auto object-contain brightness-0 invert"
                  />
                </div>
                <div className="mt-3.5 flex items-center gap-2">
                  <PaymentMethodLogo methodId="aba" size="sm" />
                  <PaymentMethodLogo methodId="acleda" size="sm" />
                  <PaymentMethodLogo methodId="wing" size="sm" />
                </div>
                <span className="mt-2.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  0% Fee Instant
                </span>
              </div>
            )}
            {slide.icon === "zap" && (
              <div className="relative flex h-48 w-48 flex-col items-center justify-center rounded-3xl border border-amber-400/30 bg-gradient-to-br from-[#1C192E] to-[#0B0F19] p-4 shadow-2xl">
                <BrandMascotLogo size="lg" />
                <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 text-xs font-extrabold text-amber-300">
                  <Zap className="h-3.5 w-3.5" />
                  {t("trackOrder")}
                </span>
                <span className="mt-1 text-[11px] font-medium text-slate-300">
                  Cambodia 24/7 Top-Up
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Carousel Controls */}
        <div className="relative z-10 mt-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIndex ? "w-7 bg-cyan-400" : "w-2 bg-white/25 hover:bg-white/45"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
